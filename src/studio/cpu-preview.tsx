import { Composition, registerRoot } from "remotion";
import { BrandWatermark } from "../shared/brand";
import { STUDIO_FRAMES, STUDIO_SHOWCASE_ITEMS, StudioShowcaseAll } from "./showcase";

const Preview: React.FC = () => (
  <>
    <StudioShowcaseAll />
    <BrandWatermark />
  </>
);

const Root: React.FC = () => (
  <Composition
    id="StudioCpuPreview"
    component={Preview}
    durationInFrames={STUDIO_SHOWCASE_ITEMS.length * STUDIO_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);

registerRoot(Root);
