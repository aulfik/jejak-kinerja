import { notFound } from "next/navigation";
import { adalahAdminCached } from "@/lib/admin-server";
import { NavAdmin } from "./nav-admin";

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const admin = await adalahAdminCached();
  if (!admin) notFound();

  return (
    <div className="jk-wadah-app mx-auto max-w-5xl space-y-6 py-2">
      <NavAdmin />
      {children}
    </div>
  );
}
