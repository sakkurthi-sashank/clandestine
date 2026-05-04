export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-background relative overflow-hidden">
      <div className="pointer-events-none relative z-10">{children}</div>
    </div>
  );
}
