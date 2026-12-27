import React from 'react';
import styled from 'styled-components';
import {
  PlaylistPageResult,
  usePlaylistPagination,
} from '../../hooks/usePagnations/usePlaylistPagination';
import { Video } from '../../types/types';

interface BroadcastPlaylistSectionProps {
  title: string;
  sectionName: string;
  fetcher: (page: number, limit: number) => Promise<PlaylistPageResult>;
  pageSize?: number;
  maxVisible?: number;
  getVideoKey?: (video: Video, index: number) => string | undefined;
}

export const BroadcastPlaylistSection: React.FC<BroadcastPlaylistSectionProps> = ({
  title,
  sectionName,
  fetcher,
  pageSize = 10,
  maxVisible = 6,
  getVideoKey = (video) => video.videoId,
}) => {
  const {
    videos,
    totalPages,
    loading,
    currentPage,
    pageGroup,
    pagesToShow,
    setPage,
    handlePrevGroup,
    handleNextGroup,
    handleVideoClick,
  } = usePlaylistPagination({ fetcher, sectionName, pageSize, maxVisible });

  return (
    <SectionWrapper>
      <SectionTitle>{title}</SectionTitle>

      {loading ? (
        <LoadingWrapper>
          <SkeletonGrid>
            {Array.from({ length: pageSize }).map((_, idx) => (
              <SkeletonCard key={idx}>
                <SkeletonThumb />
                <SkeletonText />
              </SkeletonCard>
            ))}
          </SkeletonGrid>

          <LoadingOverlay>
            <Spinner />
            <LoadingText>영상을 불러오는 중입니다...</LoadingText>
          </LoadingOverlay>
        </LoadingWrapper>
      ) : (
        <>
          <VideoGrid>
            {videos.map((video, idx) => (
              <VideoCard
                key={getVideoKey(video, idx) ?? video.videoId ?? String(idx)}
                onClick={() => handleVideoClick(video)}
              >
                <Thumbnail
                  src={video.snippet.thumbnails?.medium?.url || ''}
                  alt={video.snippet.title}
                />
                <VideoTitle>{video.snippet.title}</VideoTitle>
              </VideoCard>
            ))}
          </VideoGrid>

          <PaginationWrapper>
            {totalPages > maxVisible && (
              <ArrowButton
                onClick={handlePrevGroup}
                disabled={pageGroup === 0}
              >
                〈
              </ArrowButton>
            )}

            {pagesToShow.map((page) => (
              <PageButton
                key={page}
                onClick={() => setPage(page)}
                disabled={page === currentPage}
                active={page === currentPage}
              >
                {page}
              </PageButton>
            ))}

            {totalPages > maxVisible && (
              <ArrowButton
                onClick={handleNextGroup}
                disabled={(pageGroup + 1) * maxVisible >= totalPages}
              >
                〉
              </ArrowButton>
            )}
          </PaginationWrapper>
        </>
      )}
    </SectionWrapper>
  );
};

const SectionWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  margin-bottom: 8vw;
  ${({ theme }) => theme.media.tablet} {
    margin-top: 2vw;
  }
  ${({ theme }) => theme.media.mobile} {
    position: static;
  }
`;

const SectionTitle = styled.div`
  font-size: 2vw;
  height: 3vw;
  padding: 2vw 0 3vw 0;
  display: flex;
  align-items: center;
  ${({ theme }) => theme.media.tablet} {
    height: 4vw; /* 예: 60px 고정 */
    padding: 3vw 0;
    font-size: 3vw;
  }
  ${({ theme }) => theme.media.mobile} {
    font-size: 5vw;
    margin-bottom: 2vw;
  }
`;

const LoadingWrapper = styled.div`
  width: 100%;
  position: relative; /* ✅ overlay를 위한 기준 컨테이너 */
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 2rem;
`;

const LoadingOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  z-index: 10; /* ✅ 스켈레톤보다 위 */
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  backdrop-filter: blur(2px); /* ✅ 살짝 흐리게 */
  background: rgba(255, 255, 255, 0.4); /* ✅ 투명 배경 */
`;

const Spinner = styled.div`
  width: 48px;
  height: 48px;
  border: 4px solid #ddd;
  border-top: 4px solid #0056ff;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

const LoadingText = styled.p`
  margin-top: 1rem;
  font-size: 1rem;
  color: #444;
  font-weight: 500;
`;

const SkeletonGrid = styled.div`
  margin-top: 2rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
  width: 100%;
`;

const SkeletonCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const SkeletonThumb = styled.div`
  width: 100%;
  height: 180px;
  border-radius: 10px;
  background: linear-gradient(90deg, #e2e2e2 25%, #f5f5f5 50%, #e2e2e2 75%);
  background-size: 200% 100%;
  animation: shimmer 1.2s infinite;
  @keyframes shimmer {
    to {
      background-position: -200% 0;
    }
  }
`;

const SkeletonText = styled.div`
  width: 80%;
  height: 16px;
  margin-top: 0.8rem;
  border-radius: 6px;
  background: #ececec;
`;

/* ✅ 썸네일 리스트 그리드 */
const VideoGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
  list-style: none;
  padding: 0;
  margin-top: 2rem;
`;

/* ✅ 개별 영상 카드 */
const VideoCard = styled.li`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Thumbnail = styled.img`
  width: 100%;
  height: auto;
  border-radius: 10px;
  object-fit: cover;
`;

const VideoTitle = styled.p`
  margin-top: 0.8rem;
  font-size: 1rem;
  text-align: center;
`;

/* ✅ 새로운 페이지네이션 스타일 */
const PaginationWrapper = styled.div`
  margin-top: 3rem;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;

  ${({ theme }) => theme.media.mobile} {
    gap: 0.4rem;
  }
`;

const PageButton = styled.button<{ active?: boolean }>`
  min-width: 40px;
  height: 40px;
  padding: 0 0.8rem;
  border: none;
  background: transparent;
  color: ${({ active }) => (active ? '#0056ff' : '#444')};
  font-size: 1rem;
  font-weight: ${({ active }) => (active ? '700' : '500')};
  border-bottom: 3px solid ${({ active }) => (active ? '#0056ff' : 'transparent')};
  cursor: pointer;
  transition: all 0.25s ease;

  &:hover {
    color: #0056ff;
    border-bottom: 3px solid #0056ff;
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  ${({ theme }) => theme.media.mobile} {
    min-width: 34px;
    height: 34px;
    font-size: 0.9rem;
  }
`;

const ArrowButton = styled(PageButton)`
  color: #777;
  font-size: 1.2rem;
  border: none;
  &:hover {
    color: #0056ff;
    transform: translateY(-1px);
  }
  &:disabled {
    color: #ccc;
    border: none;
    transform: none;
  }
`;
