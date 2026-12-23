import React from 'react';
import { fetchFromSpecialPlaylists } from '../../../../types/youtube-api';
import { BroadcastPlaylistSection } from '../../../../components/Pagnations/BroadcastPlaylistSection';

export default function Special() {
  return (
    <BroadcastPlaylistSection
      title="기타영상"
      sectionName="기타영상"
      fetcher={fetchFromSpecialPlaylists}
      getVideoKey={(video, idx) => video.id ?? video.videoId ?? String(idx)}
    />
  );
}
