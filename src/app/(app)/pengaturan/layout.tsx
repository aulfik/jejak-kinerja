import { NavPengaturan } from "./nav-pengaturan";

export default function LayoutPengaturan({ children }: { children: React.ReactNode }) {
  return (
    <div className="jk-wadah-app mx-auto max-w-2xl space-y-6 py-2">
      <NavPengaturan />
      {children}
    </div>
  );
}
