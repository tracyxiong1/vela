// An engraved coastline built from a few contours and deterministic hatch lines.
export function Horizon() {
  return (
    <svg
      className="horizon"
      viewBox="0 0 420 188"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".22" stopColor="white" />
          <stop offset=".87" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="coast">
          <path fill="url(#fade)" d="M0 0h420v188H0z" />
        </mask>
        <pattern id="lines" width="4" height="3" patternUnits="userSpaceOnUse">
          <path stroke="#6a9e92" opacity=".45" strokeWidth=".8" d="M0 3 4 0" />
        </pattern>
      </defs>
      <g mask="url(#coast)">
        <circle cx="310" cy="76" r="38" fill="#ffe2b6" />
        <path
          d="M0 127Q42 88 71 109T172 125L334 122Q385 85 420 107V137H0"
          fill="#e0ebe4"
        />
        <path
          d="M0 127q38-24 65-7t75 13m165 0c45-9 46-25 72-24s23-12 45-11v39H0Z"
          fill="url(#lines)"
        />
        <path d="M0 135H420" stroke="#539a8a" />
        {Array.from({ length: 104 }, (_, i) => {
          const x = (i * 71) % 419,
            y = 138 + ((i * 13) % 43);
          return (
            <path
              key={i}
              stroke="#287666"
              opacity={0.6 - (y - 138) / 92}
              strokeWidth=".85"
              d={`M${x} ${y} q10 -1 ${4 + ((i * 41) % 54)} 0`}
            />
          );
        })}
        <g stroke="#295e55" strokeWidth="1.15" strokeLinejoin="round">
          <path d="M225 25V133M224 36 165 133M226 41 286 133" />
          <path d="M220 41Q206 89 165 124Q190 117 220 127Z" fill="#227d6d" />
          <path
            d="M218 58Q201 108 173 121M218 78Q204 107 184 118"
            stroke="#80b4a8"
            strokeWidth=".8"
          />
          <path d="M230 44Q242 81 278 120Q256 116 230 126Z" fill="#fffef8" />
          <path
            d="M230 63Q245 99 270 117L230 125Z"
            fill="url(#lines)"
            stroke="none"
          />
          <path d="M157 130q65 10 135-1l-17 11H175Z" fill="#175d51" />
          <path d="M225 26l-19 6 19 3" fill="#e8924f" stroke="none" />
          <path
            d="M85 68q7-3 14 4 1-7 12-10m10-8q7-2 10 3 2-5 9-6m-14 37q4-2 8 2 3-5 8-5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}

export function Sketch({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 114 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {index === 0 ? (
        <g transform="rotate(-18 58 40)">
          <circle cx="55" cy="40" r="29" fill="#eff8f4" />
          <ellipse cx="55" cy="40" rx="14" ry="29" />
          <path d="M26 40h58M55 11v58M31 24q24 10 48 0M31 56q24-10 48 0" />
          <ellipse
            cx="55"
            cy="40"
            rx="47"
            ry="10"
            transform="rotate(-14 55 40)"
            strokeDasharray="3 2"
          />
          <circle cx="97" cy="26" r="3.5" fill="currentColor" />
        </g>
      ) : index === 1 ? (
        <g>
          {[18, 42, 66].map((x, i) => (
            <g key={x} transform={`translate(${x} ${43 - i * 14})`}>
              <path
                d={`M0 0l12-6 12 6v${17 + i * 14}l-12 6-12-6Z`}
                fill="#faf7f0"
              />
              <path
                d={`M12 6l12-6v${17 + i * 14}l-12 6Z`}
                fill="currentColor"
                opacity=".35"
              />
              <path d={`M0 0l12 6 12-6M12 6v${17 + i * 14}`} />
            </g>
          ))}
          <path d="m10 32 17-11 9 1L55 8m-9 0h9v8" />
        </g>
      ) : (
        <g transform="rotate(12 57 39)">
          <path d="M22 20h45v52H22z" fill="#ddddef" />
          <path d="M30 12h46v54H30z" fill="#f8f8ff" />
          <path d="M38 24h20m-20 9h30m-30 8h23m-23 8h13" />
          <path d="m62 54 20-39 7 4-20 39-9 6Z" fill="#dad7f1" />
          <path d="m62 54 7 4M80 20l7 4" />
        </g>
      )}
    </svg>
  );
}
