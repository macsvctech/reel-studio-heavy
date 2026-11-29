import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { AudioVsVideoReel } from "./audio-vs-video/AudioVsVideoReel";
import { KadzNightJobsReel } from "./kadz-night-jobs/KadzNightJobsReel";
import {
  BRAND_LAB_SAMPLES,
  BrandLabAll,
  SAMPLE_COMPONENTS,
  SAMPLE_FRAMES,
} from "./brand-lab/samples";
import {
  STUDIO_FRAMES,
  STUDIO_SHOWCASE_ITEMS,
  StudioShowcaseAll,
} from "./studio/showcase";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition
        id="AudioVsVideoReel"
        component={AudioVsVideoReel}
        durationInFrames={1463}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ hideCaptions: false, showWatermark: true }}
      />
      <Composition
        id="KadzNightJobsReel"
        component={KadzNightJobsReel}
        durationInFrames={1781}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ hideCaptions: false, showWatermark: true }}
      />
      <Composition
        id="BrandLabAll"
        component={BrandLabAll}
        durationInFrames={SAMPLE_COMPONENTS.length * SAMPLE_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      {SAMPLE_COMPONENTS.map((Comp, i) => {
        const meta = BRAND_LAB_SAMPLES[i];
        return (
          <Composition
            key={meta.num}
            id={`BrandLab-${meta.num}`}
            component={Comp}
            durationInFrames={SAMPLE_FRAMES}
            fps={30}
            width={1080}
            height={1920}
          />
        );
      })}
      <Composition
        id="StudioShowcaseAll"
        component={StudioShowcaseAll}
        durationInFrames={STUDIO_SHOWCASE_ITEMS.length * STUDIO_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      {STUDIO_SHOWCASE_ITEMS.map(({ Component, meta }) => (
        <Composition
          key={meta.id}
          id={meta.compId}
          component={Component}
          durationInFrames={STUDIO_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
      ))}
    </>
  );
};
