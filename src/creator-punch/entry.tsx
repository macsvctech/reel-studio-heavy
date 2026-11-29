import { Composition, registerRoot } from 'remotion';
import { CREATOR_DURATION, creatorDuration, CreatorPunchFilm, type CreatorFilmProps } from './film';

const defaultProps: CreatorFilmProps = { sound: true, showWatermark: true };

function CreatorPunchRoot() {
  return <Composition
    id="CreatorPunchKit" component={CreatorPunchFilm} durationInFrames={CREATOR_DURATION}
    fps={30} width={1080} height={1920} defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: creatorDuration(Array.isArray(props.ids) ? props.ids.filter((id): id is string => typeof id === 'string') : undefined),
    })}
  />;
}

registerRoot(CreatorPunchRoot);
