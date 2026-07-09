const isProduction = process.env.NODE_ENV === "production";

// Frontend (Vercel) and backend (Render) live on different domains in production,
// so the cookie must be SameSite=None + Secure to be sent on cross-site requests.
// Locally the Vite dev server proxies /api same-site, so Lax + non-secure works.
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT expiry
};

export const setTokenCookie = (res, token) => {
  res.cookie("token", token, cookieOptions);
};

export const clearTokenCookie = (res) => {
  res.clearCookie("token", {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
  });
};
