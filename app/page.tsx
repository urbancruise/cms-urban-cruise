import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { env } from "@/lib/env";

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (token) {
    let valid = false;
    try {
      jwt.verify(token, env.JWT_SECRET);
      valid = true;
    } catch {
      valid = false;
    }
    redirect(valid ? "/admin" : "/login");
  }

  redirect("/login");
}
