import React from 'react';
import { fetchFromSundayWorshipPlaylists } from '../../../../types/youtube-api';
import { BroadcastPlaylistSection } from '../../../../components/Pagnations/BroadcastPlaylistSection';

export default function Worship() {
  return (
    <BroadcastPlaylistSection
      title="주일설교"
      sectionName="주일설교"
      fetcher={fetchFromSundayWorshipPlaylists}
      getVideoKey={(video, idx) => video.id ?? video.videoId ?? String(idx)}
    />
  );
}
