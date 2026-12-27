import React from 'react';
import { useLocation } from 'react-router-dom';
import styled from 'styled-components';

function VideoDetail() {
  const location = useLocation();
  const { video, sectionName } = location.state || {};

  return (
    <VideoDetailWrapper>
      {sectionName && <VideoDetailTitle>{sectionName}</VideoDetailTitle>}

      {video ? (
        <>
          <PlayerContainer>
            <ResponsiveIframe
              key={video.videoId}
              src={`https://www.youtube.com/embed/${video.videoId}?autoplay=1`}
              title={video.snippet?.title || '유튜브 영상'}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </PlayerContainer>
          <VideoDetailText>{video.snippet?.title}</VideoDetailText>
        </>
      ) : (
        <EmptyMessage>해당 영상을 불러올 수 없습니다.</EmptyMessage>
      )}
    </VideoDetailWrapper>
  );
}

export default VideoDetail;

const VideoDetailWrapper = styled.div`
  width: 100%;
  max-width: 1200px;
  margin: 0 auto 6rem;
  padding: 0 1.25rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;

  ${({ theme }) => theme.media.tablet} {
    margin-top: 1rem;
    margin-bottom: 4rem;
    padding: 0 1rem;
  }

  ${({ theme }) => theme.media.mobile} {
    margin-top: 0.75rem;
    margin-bottom: 3rem;
    padding: 0 0.75rem;
  }
`;

const VideoDetailTitle = styled.h2`
  margin: 1.5rem 0 1rem;
  font-size: clamp(1.25rem, 1.8vw, 2rem);
  line-height: 1.35;
  font-weight: 700;

  ${({ theme }) => theme.media.tablet} {
    margin: 1rem 0 0.75rem;
    font-size: clamp(1.15rem, 2.4vw, 1.6rem);
  }

  ${({ theme }) => theme.media.mobile} {
    margin: 0.75rem 0 0.5rem;
    font-size: 1.15rem;
  }
`;

/* 16:9 비율을 모든 기기에서 안정적으로 유지하는 래퍼 */
const PlayerContainer = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  background: #000;

  /* 구형 브라우저 fallback */
  @supports not (aspect-ratio: 16 / 9) {
    height: 0;
    padding-bottom: 56.25%;
  }
`;

const ResponsiveIframe = styled.iframe`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
`;

const VideoDetailText = styled.p`
  margin-top: 1rem;
  font-size: clamp(1rem, 1.25vw, 1.35rem);
  line-height: 1.5;
  font-weight: 600;
  word-break: keep-all;

  ${({ theme }) => theme.media.tablet} {
    font-size: 1.05rem;
  }

  ${({ theme }) => theme.media.mobile} {
    margin-top: 0.75rem;
    font-size: 0.95rem;
  }
`;

const EmptyMessage = styled.p`
  padding: 3rem 0;
  text-align: center;
  font-size: 1rem;
`;
