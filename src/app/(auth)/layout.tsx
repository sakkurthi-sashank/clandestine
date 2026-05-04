import PixelBlast from "@/components/pixel-blast";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-background relative overflow-hidden">
      <div className="fixed inset-0 z-0">
        <PixelBlast
          color="#14b8a6"
          variant="circle"
          pixelSize={4}
          patternScale={2.5}
          patternDensity={1}
          speed={0.35}
          edgeFade={0.6}
        />
      </div>
      <div className="pointer-events-none relative z-10">{children}</div>
    </div>
  );
}
