import { useId } from 'react';

interface SouzaLogoProps {
  className?: string;
}

const OVAL_PATH =
  'M 40.5 12.5 A 27 45 0 1 1 40.5 102.5 A 27 45 0 1 1 40.5 12.5 Z';

const LOOP_DURATION = '2.6s';
const HEAD_OFFSET = 0.85;

const TAIL_SEGMENTS = [
  { length: 72, width: 1.6, opacity: 0.14 },
  { length: 65, width: 2.3, opacity: 0.2 },
  { length: 58, width: 3.0, opacity: 0.28 },
  { length: 50, width: 3.7, opacity: 0.38 },
  { length: 42, width: 4.4, opacity: 0.5 },
  { length: 34, width: 5.1, opacity: 0.64 },
  { length: 26, width: 5.8, opacity: 0.78 },
  { length: 18, width: 6.5, opacity: 0.92 },
  { length: 10, width: 7.2, opacity: 1 },
] as const;

const ARROW_HEAD_PATH = 'M 6.8 0 L -5.4 -6.4 L -2.2 0 L -5.4 6.4 Z';

export function SouzaLogo({ className = 'h-14 sm:h-[72px]' }: SouzaLogoProps) {
  const rawId = useId();
  const pathId = `souza-oval-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <span
      className={`relative inline-block aspect-[246/116] shrink-0 select-none ${className}`}
      role="img"
      aria-label="Souza Feira do Rolo"
    >
      <img
        src="/assets/aistudio/souza_logo_base.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="w-full h-full object-contain block pointer-events-none"
      />

      <svg
        viewBox="0 0 246 116"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      >
        <defs>
          <path id={pathId} d={OVAL_PATH} />
        </defs>

        {/* Single animated arrow chasing its own tail clockwise around the S in an oval */}
        <g className="souza-arrow-animated">
          {TAIL_SEGMENTS.map((seg) => {
            const fromOffset = seg.length + HEAD_OFFSET;
            const toOffset = fromOffset - 100;
            return (
              <path
                key={seg.length}
                d={OVAL_PATH}
                pathLength={100}
                fill="none"
                stroke="#BE5937"
                strokeWidth={seg.width}
                strokeOpacity={seg.opacity}
                strokeLinecap="butt"
                strokeDasharray={`${seg.length} ${100 - seg.length}`}
                strokeDashoffset={fromOffset}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from={String(fromOffset)}
                  to={String(toOffset)}
                  dur={LOOP_DURATION}
                  repeatCount="indefinite"
                />
              </path>
            );
          })}

          <path d={ARROW_HEAD_PATH} fill="#BE5937">
            <animateMotion
              dur={LOOP_DURATION}
              repeatCount="indefinite"
              rotate="auto"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          </path>
        </g>

        {/* Static fallback for users with reduced motion enabled */}
        <g className="souza-arrow-static">
          {TAIL_SEGMENTS.map((seg) => (
            <path
              key={seg.length}
              d={OVAL_PATH}
              pathLength={100}
              fill="none"
              stroke="#BE5937"
              strokeWidth={seg.width}
              strokeOpacity={seg.opacity}
              strokeLinecap="butt"
              strokeDasharray={`${seg.length} ${100 - seg.length}`}
              strokeDashoffset={seg.length + HEAD_OFFSET}
            />
          ))}
          <path
            d={ARROW_HEAD_PATH}
            fill="#BE5937"
            transform="translate(40.5 12.5)"
          />
        </g>
      </svg>
    </span>
  );
}
