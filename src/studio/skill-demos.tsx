import {
  AudioMixMeter,
  BehindSubjectTitle,
  CaptionToneFlip,
  FullFrameToSplit,
  ScreenCameraCursor,
  WaveformCutMarkers,
} from "../templates/studio";

// The showcase keeps the original presets, including their sound cues.
export const SkillDemoSilenceAndSync = () => <WaveformCutMarkers sound />;
export const SkillDemoAdaptiveCaptions = () => <CaptionToneFlip sound />;
export const SkillDemoScreenCamera = () => <ScreenCameraCursor sound />;
export const SkillDemoBehindHeadMatte = () => <BehindSubjectTitle sound />;
export const SkillDemoFullToSplit = () => <FullFrameToSplit sound />;
export const SkillDemoAudioVerification = () => <AudioMixMeter sound />;
