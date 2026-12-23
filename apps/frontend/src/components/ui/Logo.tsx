import type { ImgHTMLAttributes } from 'react';

export type LogoVariant = 'black' | 'white' | 'white-on-black';

export interface LogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  variant?: LogoVariant;
  alt?: string;
}

const LOGO_SRC: Record<LogoVariant, string> = {
  black: '/black-logo.svg',
  white: '/white-logo.svg',
  'white-on-black': '/white-on-black-logo.svg',
};

export function Logo({
  variant = 'black',
  alt = 'MEP Logo',
  className = 'h-7 w-auto',
  ...rest
}: LogoProps) {
  return (
    <img
      src={LOGO_SRC[variant]}
      alt={alt}
      className={className}
      {...rest}
    />
  );
}

