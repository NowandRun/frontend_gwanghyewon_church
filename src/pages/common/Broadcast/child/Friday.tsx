import React from 'react';
import { fetchFromFridayWorshipPlaylists } from '../../../../types/youtube-api';
import { BroadcastPlaylistSection } from '../../../../components/Pagnations/BroadcastPlaylistSection';

export default function Friday() {
  return (
    <BroadcastPlaylistSection
      title="금요설교"
      sectionName="금요설교"
      fetcher={fetchFromFridayWorshipPlaylists}
      getVideoKey={(video, idx) => video.id ?? video.videoId ?? String(idx)}
    />
  );
}
