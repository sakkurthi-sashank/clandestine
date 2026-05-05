import Image from "next/image";

export const BrandLogo = ({
  height = 36,
  width = 150,
}: {
  height?: number;
  width?: number;
}) => {
  return (
    <div className="flex items-center" aria-label="Clandestine" role="img">
      <Image
        src="/dark-logo.svg"
        alt="Clandestine"
        width={width}
        height={height}
        priority
        className="block dark:hidden"
      />
      <Image
        src="/light-logo.svg"
        alt="Clandestine"
        width={width}
        height={height}
        priority
        className="hidden dark:block"
      />
    </div>
  );
};
