/** The study at Quillon Row, drawn once and used by the title page and the desk. */
const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const books = Array.from({ length: 58 }, (_, i) => ({ w: 11 + rnd(i) * 13, h: 74 + rnd(i + 99) * 30, c: ['#5c2430', '#25453a', '#7a5a2c', '#33302b', '#3d5148', '#8a6a3a', '#472029'][Math.floor(rnd(i + 7) * 7)] }));

function Shelf({ y, from, to }: { y: number; from: number; to: number }) {
  let x = 1296;
  return <g>
    {books.slice(from, to).map((b, i) => { const at = x; x += b.w + 1.5; return x > 1574 ? null : <g key={i}><rect x={at} y={y - b.h} width={b.w} height={b.h} fill={b.c} /><rect x={at} y={y - b.h + 12} width={b.w} height={3} fill="#d9a45066" /></g>; })}
    <rect x={1280} y={y} width={310} height={12} fill="#3a2618" />
  </g>;
}
export function Scene() {
  return (
    <svg className="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".62" /><stop offset=".45" stopColor="#e59b3c" stopOpacity=".2" /><stop offset="1" stopColor="#e59b3c" stopOpacity="0" /></radialGradient>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141d22" /><stop offset="1" stopColor="#3c4a4a" /></linearGradient>
        <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b4527" /><stop offset="1" stopColor="#2f1c10" /></linearGradient>
        <pattern id="paper" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#1f3329" /><path d="M40 8c10 12 10 22 0 32c-10-10-10-20 0-32zM0 48c10 12 10 22 0 32M80 48c-10 12-10 22 0 32" fill="none" stroke="#2a4437" strokeWidth="2" /></pattern>
        <clipPath id="pane"><rect x="70" y="70" width="330" height="440" /></clipPath>
      </defs>
      <rect width="1600" height="900" fill="url(#paper)" />
      <rect y="560" width="1600" height="110" fill="#18261f" /><rect y="556" width="1600" height="8" fill="#0f1814" />

      <g clipPath="url(#pane)">
        <rect x="70" y="70" width="330" height="440" fill="url(#sky)" />
        <g fill="#10181a">
          <path d="M70 510V330h40v-30h30v60h36V270l22-34 22 34v90h34V320h52v50h30V290h18l8-40 8 40h30v220z" />
          <path d="M70 510V400h60v-26h48v40h70v-50h60v44h92v102z" fill="#0a1012" />
        </g>
        {Array.from({ length: 26 }, (_, i) => <rect key={i} x={82 + rnd(i) * 300} y={345 + rnd(i + 40) * 140} width={5} height={8} fill="#e8b25a" opacity={0.35 + rnd(i + 80) * 0.6} />)}
        <g className="rain" stroke="#b9cfd0" strokeWidth="1.2" opacity=".45">
          {Array.from({ length: 70 }, (_, i) => { const x = 60 + rnd(i + 200) * 360, y = -380 + rnd(i + 300) * 890; return <path key={i} d={`M${x} ${y}l-7 30`} />; })}
        </g>
      </g>
      <g fill="none" stroke="#4a3120" strokeWidth="16"><rect x="70" y="70" width="330" height="440" /><path d="M235 70V510M70 290H400" strokeWidth="9" /></g>
      <rect x="50" y="510" width="370" height="20" fill="#4a3120" />
      <path d="M26 40h52c10 170-2 340-34 510H18zM444 40h-52c-10 170 2 340 34 510h26z" fill="#4d1c26" /><path d="M40 40c6 170 0 340-14 510M430 40c-6 170 0 340 14 510" stroke="#6b2a36" strokeWidth="6" fill="none" />
      <rect x="10" y="30" width="450" height="12" rx="6" fill="#a9782f" />

      <g>
        <rect x="520" y="70" width="640" height="370" fill="#3a2618" /><rect x="536" y="86" width="608" height="338" fill="#a47a4c" />
        {Array.from({ length: 90 }, (_, i) => <circle key={i} cx={540 + rnd(i + 500) * 600} cy={90 + rnd(i + 600) * 330} r={1 + rnd(i) * 1.6} fill="#7d5a35" />)}
        <g transform="rotate(-4 640 170)"><rect x="575" y="115" width="130" height="98" fill="#ece0c4" /><path d="M590 135h92M590 150h98M590 165h70" stroke="#5a5046" strokeWidth="3" /></g>
        <g transform="rotate(3 850 160)"><rect x="790" y="104" width="112" height="124" fill="#f1ead8" /><rect x="800" y="114" width="92" height="78" fill="#4a5a58" /><path d="M846 126c14 0 20 12 18 24c-2 10-8 16-18 16s-16-6-18-16c-2-12 4-24 18-24zM812 192c4-18 18-24 34-24s30 6 34 24z" fill="#c9b79a" /></g>
        <g transform="rotate(5 1040 190)"><rect x="980" y="130" width="124" height="86" fill="#e6d6ae" /><path d="M994 150h90M994 166h96M994 182h50" stroke="#5a5046" strokeWidth="3" /></g>
        <g transform="rotate(-3 720 330)"><rect x="660" y="282" width="126" height="92" fill="#d9c79c" /><path d="M674 302h94M674 318h80" stroke="#5a5046" strokeWidth="3" /></g>
        <g transform="rotate(4 960 335)"><rect x="894" y="290" width="138" height="88" fill="#ece0c4" /><path d="M908 310h108M908 326h90M908 342h100" stroke="#5a5046" strokeWidth="3" /></g>
        <path d="M640 122L846 112L1042 138M846 112L722 290M1042 138L962 296M722 290L962 296" stroke="#a3283a" strokeWidth="3" fill="none" />
        {[[640, 122], [846, 112], [1042, 138], [722, 290], [962, 296]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#c2384b" />)}
      </g>

      <rect x="1270" y="60" width="330" height="500" fill="#24170f" /><path d="M1270 60h330v10h-330z" fill="#4a3120" />
      <Shelf y={190} from={0} to={19} /><Shelf y={320} from={19} to={38} /><Shelf y={450} from={38} to={58} />
      <rect x="1262" y="60" width="16" height="500" fill="#3a2618" />

      <path d="M0 640h1600v260H0z" fill="url(#wood)" /><path d="M0 640h1600v12H0z" fill="#8a5c34" />
      {[690, 742, 800, 862].map((y) => <path key={y} d={`M0 ${y}q400 ${8} 800 0t800 0`} stroke="#24140b" strokeWidth="2" fill="none" opacity=".5" />)}

      <g>
        <rect x="560" y="452" width="330" height="214" rx="10" fill="#22201d" /><rect x="576" y="468" width="298" height="180" fill="#0c1511" />
        <g stroke="#7fbf8f" strokeWidth="4" opacity=".85"><path d="M592 490h120M592 508h200M592 526h160M592 544h230M592 562h90M592 580h180" /><path className="caret" d="M592 604h14" strokeWidth="12" /></g>
        <path d="M700 666h50l10 28h-70z" fill="#1a1815" /><rect x="660" y="692" width="130" height="9" rx="4" fill="#1a1815" />
        <path d="M570 716h310l26 46H546z" fill="#2c2925" />{[724, 735, 747].map((y) => <path key={y} d={`M${572 - (y - 720)} ${y}h${306 + (y - 720) * 2}`} stroke="#4a463f" strokeWidth="6" strokeDasharray="15 4" />)}
      </g>
      <g>
        <rect x="948" y="430" width="156" height="262" rx="5" fill="#3b403f" /><rect x="958" y="440" width="136" height="242" fill="#141716" />
        <rect x="970" y="452" width="74" height="96" fill="#1f4a38" /><rect x="984" y="466" width="34" height="34" fill="#8b9491" /><path d="M1052 456v88M1062 456v88" stroke="#25513f" strokeWidth="7" /><rect x="970" y="620" width="112" height="50" fill="#555b59" /><circle cx="1024" cy="645" r="17" fill="#222625" /><rect x="1000" y="566" width="72" height="42" fill="#a9adaa" /><path d="M1000 588c-22 4-24-20-10-42" stroke="#a3283a" strokeWidth="4" fill="none" />
      </g>
      <g><path d="M1240 700h180l12 22h-204z" fill="#1c1a17" /><path d="M1250 640h160l14 62h-188z" fill="#2b2b27" /><rect x="1240" y="632" width="180" height="12" rx="6" fill="#4a4942" /><path d="M1270 560h118v76h-118z" fill="#efe6cf" /><path d="M1284 580h88M1284 594h92M1284 608h60" stroke="#6b6254" strokeWidth="3" />{[656, 670, 684].map((y) => <path key={y} d={`M${1262 - (y - 656) / 3} ${y}h${136 + (y - 656) / 1.5}`} stroke="#c9bd9d" strokeWidth="7" strokeDasharray="8 7" />)}</g>
      <g transform="rotate(-6 330 760)"><rect x="200" y="700" width="250" height="150" fill="#b98f52" /><path d="M200 700h90l12-16h70v16z" fill="#a87f45" /><rect x="222" y="716" width="206" height="118" fill="#eaddbf" /><path d="M240 740h120M240 758h166M240 776h150M240 794h166" stroke="#5a5046" strokeWidth="3" /><rect x="372" y="724" width="40" height="22" fill="none" stroke="#8c2634" strokeWidth="3" /></g>
      <g><path d="M560 800h230l14 14v72H546v-72z" fill="#4a2f1a" /><rect x="546" y="814" width="258" height="72" fill="#6d4526" /><path d="M556 822h238v56H556z" fill="none" stroke="#3a2313" strokeWidth="3" /><path d="M566 800l8-26h204l8 26z" fill="#e9dcc0" />{[590, 622, 654, 686, 718, 750].map((x, i) => <path key={x} d={`M${x} 774v${-9 - (i % 3) * 4}h22v${9 + (i % 3) * 4}z`} fill={i % 2 ? '#d9a450' : '#f1ead8'} />)}<rect x="650" y="836" width="50" height="22" fill="#e9dcc0" /><path d="M662 868h26" stroke="#c99a4a" strokeWidth="6" /></g>
      <g transform="rotate(5 1090 800)"><rect x="980" y="742" width="212" height="126" rx="4" fill="#4d1c26" /><rect x="988" y="746" width="98" height="116" fill="#f0e6cc" /><rect x="1088" y="746" width="98" height="116" fill="#eadfc2" /><path d="M998 764h78M998 778h70M998 792h76M1100 764h74M1100 778h60" stroke="#6b6254" strokeWidth="2.5" /><path d="M1180 836l40-62" stroke="#1b1916" strokeWidth="7" /></g>
      <g><ellipse cx="1500" cy="760" rx="56" ry="13" fill="#1a120c" /><path d="M1462 690h72l-6 66h-60z" fill="#e9dcc0" /><path d="M1534 702c26-2 26 34-4 36" stroke="#e9dcc0" strokeWidth="8" fill="none" /><ellipse cx="1498" cy="691" rx="36" ry="8" fill="#5a3418" /><path className="steam" d="M1488 676c-10-16 10-22 0-40M1508 676c-10-16 10-22 0-40" stroke="#e9dcc0" strokeWidth="3" opacity=".35" fill="none" /></g>
      <g><path d="M470 700h70l8 14h-86z" fill="#8a6425" /><path d="M500 700c-4-90-40-130-10-206" stroke="#a9782f" strokeWidth="9" fill="none" /><path d="M430 500c6-54 104-60 124-6l10 22H424z" fill="#2c5a45" /><path d="M430 516h130" stroke="#ffd98a" strokeWidth="6" /></g>
      <ellipse className="lamp" cx="495" cy="590" rx="430" ry="330" fill="url(#glow)" />
    </svg>
  );
}
