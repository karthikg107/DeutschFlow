import { createContext, useContext } from "react";

// Kept out of AuthContext.jsx so that file exports only a component,
// which React Fast Refresh needs to hot-reload it.
export const AuthContext = createContext(null);

export const useAuth = () => {
  return useContext(AuthContext);
};
