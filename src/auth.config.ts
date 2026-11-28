import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "@/types/service";

// Shared by auth.ts and proxy.ts. Kept free of database imports so the proxy can read the
// session cookie without pulling in server-only modules.
export const authConfig = {
  trustHost: true,
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role as UserRole | undefined;
        token.engineerId = user.engineerId;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = token.role as UserRole | undefined;
        session.user.engineerId = token.engineerId as string | undefined;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
//Test for commit