import { createContext, useContext } from "react";

export const CurrentUserContext = createContext({ user: null });

/** The signed-in user as loaded by the app shell. `user` is null until loaded. */
export function useCurrentUser() {
  return useContext(CurrentUserContext);
}
