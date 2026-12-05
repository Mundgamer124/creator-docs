import React from "react";
import { AbsoluteFill, Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const Teste: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame, fps, config: { damping: 12 } });
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "#101830", justifyContent: "center", alignItems: "center" }}>
      <h1 style={{ color: "white", fontSize: 110, fontFamily: "sans-serif", transform: `scale(${scale})`, opacity }}>
        Teste Remotion
      </h1>
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <Composition id="Teste" component={Teste} durationInFrames={90} fps={30} width={1920} height={1080} />
);
