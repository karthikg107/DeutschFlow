import prisma from "../prisma/prismaClient.js";

// Pronunciation and scenario lessons live in static frontend data files
// (src/data/pronunciationSentences.js, src/data/speakingScenarios.js) rather
// than the database, so they're validated against a mirrored allowlist here.
// Grammar lessons are DB-backed (Topic.slug) and are looked up directly.
const PRONUNCIATION_LEVELS = ["a1", "a2", "b1"];

const SCENARIO_IDS_BY_LEVEL = {
  a1: [1, 2, 3, 4, 10, 11, 12],
  a2: [5, 6, 7, 13, 14, 15, 16],
  b1: [8, 9, 17, 18, 19],
};

const isValidLessonSlug = async (lessonSlug) => {
  if (lessonSlug === "talk-with-mia") return true;

  const pronunciationMatch = lessonSlug.match(/^pronunciation-([a-z0-9]+)$/);
  if (pronunciationMatch) {
    return PRONUNCIATION_LEVELS.includes(pronunciationMatch[1]);
  }

  const scenarioMatch = lessonSlug.match(/^scenario-([a-z0-9]+)-(\d+)$/);
  if (scenarioMatch) {
    const [, level, id] = scenarioMatch;
    return (SCENARIO_IDS_BY_LEVEL[level] || []).includes(Number(id));
  }

  const topic = await prisma.topic.findUnique({
    where: { slug: lessonSlug },
  });

  return !!topic;
};

export const saveProgress = async (
  req,
  res
) => {

  try {

    const { lessonSlug } = req.body;

    if (!lessonSlug || typeof lessonSlug !== "string") {
      return res.status(400).json({ message: "lessonSlug is required" });
    }

    if (!(await isValidLessonSlug(lessonSlug))) {
      return res.status(400).json({ message: "Unknown lesson" });
    }

    // check existing progress
    const existingProgress =
      await prisma.lessonProgress.findUnique({
        where: {
          userId_lessonSlug: {
            userId: req.user.id,
            lessonSlug,
          },
        },
      });

    // save progress
    const progress =
      await prisma.lessonProgress.upsert({
        where: {
          userId_lessonSlug: {
            userId: req.user.id,
            lessonSlug,
          },
        },

        update: {
          completed: true,
        },

        create: {
          userId: req.user.id,
          lessonSlug,
          completed: true,
        },
      });

    // only reward XP if lesson completed first time
    if (!existingProgress) {

      const xpReward =
        lessonSlug.startsWith("pronunciation-") ? 8  :
        lessonSlug.startsWith("scenario-")      ? 12 :
        lessonSlug.startsWith("talk-with-mia")  ? 15 : 10;

      const user =
        await prisma.user.findUnique({
          where: {
            id: req.user.id,
          },
        });

      const today = new Date();

      const lastActive =
        user.lastActiveDate
          ? new Date(user.lastActiveDate)
          : null;

      let streak = user.streak;

      // normalize dates
      const todayDate =
        new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate()
        );

      const lastDate =
        lastActive
          ? new Date(
              lastActive.getFullYear(),
              lastActive.getMonth(),
              lastActive.getDate()
            )
          : null;

      const diffDays =
        lastDate
          ? Math.floor(
              (todayDate - lastDate)
              / (1000 * 60 * 60 * 24)
            )
          : null;

      // streak logic
      if (diffDays === 1) {
        streak += 1;
      }

      else if (diffDays > 1 || diffDays === null) {
        streak = 1;
      }

      // same day => no streak increase

      await prisma.user.update({
        where: {
          id: req.user.id,
        },

        data: {
          xp: {
            increment: xpReward,
          },

          streak,

          lastActiveDate: today,
        },
      });
    }

    res.json(progress);

  } catch (error) {

    console.error("progress error:", error);

    res.status(500).json({
      message: "Something went wrong. Please try again.",
    });
  }
};

export const getProgress = async (
  req,
  res
) => {

  try {

    const progress =
      await prisma.lessonProgress.findMany({
        where: {
          userId: req.user.id,
        },
      });

    res.json(progress);

  } catch (error) {

    console.error("progress error:", error);

    res.status(500).json({
      message: "Something went wrong. Please try again.",
    });
  }
};