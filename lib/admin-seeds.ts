import { and, inArray, isNotNull, sql } from "drizzle-orm";
import { users } from "@/drizzle/schema";
import { normalizeEmail } from "@/lib/oauth-identity";

const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((value) => value.trim())
  .filter(Boolean).map((value) => {
    const email = normalizeEmail(value);
    if (!email) throw new Error("ADMIN_EMAILS 只接受以逗号分隔的有效邮箱。");
    return email;
  });

export const listedAdmin = sql<boolean>`${and(
  isNotNull(users.emailVerified),
  isNotNull(users.email),
  inArray(sql`lower(btrim(${users.email}))`, adminEmails),
)}`;

export const effectiveUserRole = sql<typeof users.$inferSelect.role>`
  case when ${listedAdmin} then 'admin' else ${users.role} end
`;
