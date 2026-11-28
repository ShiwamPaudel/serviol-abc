import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { verifyPassword } from "@/lib/password";
import { loadCalendarMode } from "@/lib/settings";
import { dataService } from "@/lib/turso/service";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

class InvalidLoginInputError extends CredentialsSignin {
  code = "invalid_login_input";
}

class UserNotFoundError extends CredentialsSignin {
  code = "user_not_found";
}

class PasswordMismatchError extends CredentialsSignin {
  code = "password_mismatch";
}

class UserInactiveError extends CredentialsSignin {
  code = "user_inactive";
}

class PasswordNotConfiguredError extends CredentialsSignin {
  code = "password_not_configured";
}

const nextAuth = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) throw new InvalidLoginInputError();

        const users = await dataService.users();
        const user = users.find((candidate) => candidate.Email.toLowerCase() === parsed.data.email.toLowerCase());

        if (!user) throw new UserNotFoundError();
        if (user.ActiveStatus === "Inactive") throw new UserInactiveError();
        if (!user.PasswordHash) throw new PasswordNotConfiguredError();
        if (!verifyPassword(parsed.data.password, user.PasswordHash)) throw new PasswordMismatchError();

        return {
          id: user.UserID,
          name: user.Name,
          email: user.Email,
          role: user.Role,
          engineerId: user.EngineerID,
        };
      },
    }),
  ],
});

export const { handlers, signIn, signOut } = nextAuth;

/**
 * The signed-in session. Also loads the organisation's calendar setting (AD or BS) for this request,
 * so every page and route that checks the session formats dates in the chosen calendar.
 */
export async function auth() {
  const [session] = await Promise.all([nextAuth.auth(), loadCalendarMode()]);
  return session;
}
