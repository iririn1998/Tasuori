import preview from "../../.storybook/preview.tsx";
import tokensCss from "./tokens.css?raw";
import styles from "./tokens.stories.module.css";

type Token = {
  name: string;
  value: string;
  resolvedValue?: string;
};

const resolveValue = (
  value: string,
  tokenMap: Map<string, string>,
  seen = new Set<string>(),
): string =>
  value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (match, name: string) => {
    if (seen.has(name)) {
      return match;
    }
    const target = tokenMap.get(name);
    if (!target) {
      return match;
    }
    const nextSeen = new Set(seen);
    nextSeen.add(name);
    return resolveValue(target, tokenMap, nextSeen);
  });

const parseTokens = (css: string): Token[] => {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rawTokens = Array.from(
    withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g),
    ([, name, value]) => ({
      name,
      value: value.replace(/\s+/g, " ").trim(),
    }),
  );
  const tokenMap = new Map(rawTokens.map((token) => [token.name, token.value]));

  return rawTokens.map((token) => {
    if (!token.value.includes("var(")) {
      return token;
    }
    const resolvedValue = resolveValue(token.value, tokenMap);
    return resolvedValue !== token.value ? { ...token, resolvedValue } : token;
  });
};

const allTokens = parseTokens(tokensCss);

const colorTokens = allTokens.filter((token) => token.name.startsWith("--color-"));
const fontFamilyTokens = allTokens.filter((token) => token.name.startsWith("--font-family-"));
const fontSizeTokens = allTokens.filter((token) => token.name.startsWith("--font-size-"));
const fontWeightTokens = allTokens.filter((token) => token.name.startsWith("--font-weight-"));
const lineHeightTokens = allTokens.filter((token) => token.name.startsWith("--line-height-"));
const fontShorthandTokens = allTokens.filter(
  (token) =>
    token.name.startsWith("--font-") &&
    !token.name.startsWith("--font-family-") &&
    !token.name.startsWith("--font-size-") &&
    !token.name.startsWith("--font-weight-"),
);
const spaceTokens = allTokens.filter((token) => token.name.startsWith("--space-"));
const sizeTokens = allTokens.filter((token) => token.name.startsWith("--size-"));
const borderWidthTokens = allTokens.filter((token) => token.name.startsWith("--border-width-"));
const radiusTokens = allTokens.filter((token) => token.name.startsWith("--radius-"));
const shadowTokens = allTokens.filter((token) => token.name.startsWith("--shadow-"));

const SAMPLE_TEXT = "タスク管理をシンプルに — Tasuori 0123456789";
const MULTILINE_SAMPLE =
  "個人または最大 10 人のチームで使う、PC 向けのタスク管理 Web アプリ。行間の違いを確認するための複数行サンプルテキストです。";

const TokenText = ({ token }: { token: Token }) => (
  <>
    <code className={styles.tokenName}>{token.name}</code>
    <code className={styles.tokenValue}>{token.value}</code>
    {token.resolvedValue && (
      <code className={styles.tokenValue}>resolved: {token.resolvedValue}</code>
    )}
  </>
);

const ColorsSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Colors</h2>
    <div className={styles.colorGrid}>
      {colorTokens.map((token) => (
        <div key={token.name} className={styles.colorCard}>
          <div className={styles.swatchChecker}>
            <div className={styles.swatchColor} style={{ backgroundColor: `var(${token.name})` }} />
          </div>
          <div className={styles.tokenMeta}>
            <TokenText token={token} />
          </div>
        </div>
      ))}
    </div>
  </section>
);

const TypographySection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Typography</h2>

    <h3 className={styles.subheading}>Font Shorthand</h3>
    <div className={styles.list}>
      {fontShorthandTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <p className={styles.typeSample} style={{ font: `var(${token.name})` }}>
            {SAMPLE_TEXT}
          </p>
        </div>
      ))}
    </div>

    <h3 className={styles.subheading}>Font Family</h3>
    <div className={styles.list}>
      {fontFamilyTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <p
            className={styles.typeSample}
            style={{
              fontFamily: `var(${token.name})`,
              fontSize: "var(--font-size-md)",
              lineHeight: "var(--line-height-relaxed)",
            }}
          >
            {SAMPLE_TEXT}
          </p>
        </div>
      ))}
    </div>

    <h3 className={styles.subheading}>Font Size</h3>
    <div className={styles.list}>
      {fontSizeTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <p
            className={styles.typeSample}
            style={{
              fontFamily: "var(--font-family-sans)",
              fontSize: `var(${token.name})`,
              lineHeight: "var(--line-height-normal)",
            }}
          >
            {SAMPLE_TEXT}
          </p>
        </div>
      ))}
    </div>

    <h3 className={styles.subheading}>Font Weight</h3>
    <div className={styles.list}>
      {fontWeightTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <p
            className={styles.typeSample}
            style={{
              fontFamily: "var(--font-family-sans)",
              fontSize: "var(--font-size-md)",
              fontWeight: `var(${token.name})`,
              lineHeight: "var(--line-height-normal)",
            }}
          >
            {SAMPLE_TEXT}
          </p>
        </div>
      ))}
    </div>

    <h3 className={styles.subheading}>Line Height</h3>
    <div className={styles.list}>
      {lineHeightTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <p
            className={styles.typeSample}
            style={{
              fontFamily: "var(--font-family-sans)",
              fontSize: "var(--font-size-sm)",
              lineHeight: `var(${token.name})`,
              maxWidth: "var(--size-snackbar)",
            }}
          >
            {MULTILINE_SAMPLE}
          </p>
        </div>
      ))}
    </div>
  </section>
);

const SpacingSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Spacing</h2>
    <div className={styles.list}>
      {spaceTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <div className={styles.barTrack}>
            <div className={styles.spaceBar} style={{ width: `var(${token.name})` }} />
          </div>
        </div>
      ))}
    </div>
  </section>
);

const SizesSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Sizes</h2>
    <div className={styles.list}>
      {sizeTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <div className={styles.barTrack}>
            <div className={styles.sizeBar} style={{ width: `var(${token.name})` }} />
          </div>
        </div>
      ))}
    </div>
  </section>
);

const BorderWidthSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Border Width</h2>
    <div className={styles.list}>
      {borderWidthTokens.map((token) => (
        <div key={token.name} className={styles.listRow}>
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
          <div className={styles.borderSample} style={{ borderTopWidth: `var(${token.name})` }} />
        </div>
      ))}
    </div>
  </section>
);

const RadiusSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Radius</h2>
    <div className={styles.visualGrid}>
      {radiusTokens.map((token) => (
        <div key={token.name} className={styles.radiusCard}>
          <div className={styles.radiusBox} style={{ borderRadius: `var(${token.name})` }} />
          <div className={styles.typeInfo}>
            <TokenText token={token} />
          </div>
        </div>
      ))}
    </div>
  </section>
);

const ShadowSection = () => (
  <section className={styles.section}>
    <h2 className={styles.heading}>Shadow</h2>
    <div className={styles.shadowGrid}>
      {shadowTokens.map((token) => (
        <div
          key={token.name}
          className={styles.shadowCard}
          style={{ boxShadow: `var(${token.name})` }}
        >
          <TokenText token={token} />
        </div>
      ))}
    </div>
  </section>
);

const meta = preview.meta({
  title: "styles/Tokens",
  parameters: { layout: "padded" },
});

export const All = meta.story({
  render: () => (
    <div className={styles.page}>
      <ColorsSection />
      <TypographySection />
      <SpacingSection />
      <SizesSection />
      <BorderWidthSection />
      <RadiusSection />
      <ShadowSection />
    </div>
  ),
});

export const Colors = meta.story({
  render: () => <ColorsSection />,
});

export const Typography = meta.story({
  render: () => <TypographySection />,
});

export const Spacing = meta.story({
  render: () => <SpacingSection />,
});

export const Sizes = meta.story({
  render: () => <SizesSection />,
});

export const BorderWidth = meta.story({
  render: () => <BorderWidthSection />,
});

export const Radius = meta.story({
  render: () => <RadiusSection />,
});

export const Shadow = meta.story({
  render: () => <ShadowSection />,
});
