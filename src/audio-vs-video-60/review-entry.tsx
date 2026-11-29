import { Composition, registerRoot } from "remotion";
import { ListeningSeat } from "./ListeningSeat";
import plan from "./plan.json";

const ListeningSeatReview = () => (
  <Composition id="ListeningSeat60" component={ListeningSeat} durationInFrames={plan.totalFrames}
    fps={plan.fps} width={1080} height={1920} defaultProps={{ showWatermark: true, showVfx: true }} />
);

registerRoot(ListeningSeatReview);
