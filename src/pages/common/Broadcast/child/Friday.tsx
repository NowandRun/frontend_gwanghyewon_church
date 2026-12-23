import React, { useEffect, useState } from 'react';
import { Video } from '../../../../types/types';
import { fetchFromFridayWorshipPlaylists } from '../../../../types/youtube-api';
import styled from 'styled-components';
import { useNavigate, useSearchParams } from 'react-router-dom'; // <-- 변경

function Friday() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const maxVisible = 6;

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // URL 쿼리에서 페이지 복원 (없거나 잘못된 값이면 1)
  const rawPage = Number(searchParams.get('page'));
  const currentPage = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  // currentPage 기준으로 페이지 그룹을 파생 계산
  const pageGroup = Math.floor((currentPage - 1) / maxVisible);

  const setPage = (nextPage: number, replace = false) => {
    const safePage = Math.max(1, nextPage);
    const nextParams = new URLSearchParams(searchParams);
    if (safePage === 1) {
      nextParams.delete('page');
    } else {
      nextParams.set('page', String(safePage));
    }
    setSearchParams(nextParams, { replace });
  };

  useEffect(() => {
    let cancelled = false;

    const loadVideos = async () => {
      setLoading(true);
      try {
        const { videos, totalPages: fetchedTotalPages } = await fetchFromFridayWorshipPlaylists(
          currentPage,
          10,
        );

        if (cancelled) return;

        setVideos(videos);
        setTotalPages(fetchedTotalPages);

        // 전체 페이지 수보다 큰 쿼리(?page=999)로 들어온 경우 마지막 페이지로 보정
        if (fetchedTotalPages > 0 && currentPage > fetchedTotalPages) {
          setPage(fetchedTotalPages, true);
        }
      } catch (err) {
        if (!cancelled) console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadVideos();

    return () => {
      cancelled = true;
    };
  }, [currentPage]);

  const startPage = pageGroup * maxVisible + 1;
  const endPage = totalPages > 0 ? Math.min(startPage + maxVisible - 1, totalPages) : 0;
  const pagesToShow =
    endPage >= startPage
      ? Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i)
      : [];
  const handlePrevGroup = () => {
    if (pageGroup > 0) {
      const prevGroup = pageGroup - 1;
      const targetPage = Math.min((prevGroup + 1) * maxVisible, totalPages);
      setPage(targetPage);
    }
  };

  const handleNextGroup = () => {
    if ((pageGroup + 1) * maxVisible < totalPages) {
      const nextGroup = pageGroup + 1;
      const targetPage = nextGroup * maxVisible + 1;
      setPage(targetPage);
    }
  };

  const handleVideoClick = (video: Video) => {
    navigate(`${video.videoId}`, {
      state: { video, sectionName: '금요설교', fromPage: currentPage },
    });
  };

  return (
    <FridayWrapper>
      <FridayTitle>금요설교</FridayTitle>
      {/* ✅ 로딩 중 */}
      {loading ? (
        <FridayLoadingWrapper>
          <FridaySkeletonGrid>
            {Array.from({ length: 10 }).map((_, idx) => (
              <FridaySkeletonCard key={idx}>
                <FridaySkeletonThumb />
                <FridaySkeletonText />
              </FridaySkeletonCard>
            ))}
          </FridaySkeletonGrid>

          {/* ✅ 스켈레톤 위로 겹치게 올림 */}
          <FridayLoadingOverlay>
            <Spinner />
            <FridayLoadingText>영상을 불러오는 중입니다...</FridayLoadingText>
          </FridayLoadingOverlay>
        </FridayLoadingWrapper>
      ) : (
        <>
          {/* 영상 리스트 */}
          <FridayVideoGrid>
            {videos.map((video) => (
              <FridayVideoCard
                key={video.videoId}
                onClick={() => handleVideoClick(video)}
              >
                <FridayThumbnail
                  src={video.snippet.thumbnails?.medium?.url || ''}
                  alt={video.snippet.title}
                />
                <FridayVideoTitle>{video.snippet.title}</FridayVideoTitle>
              </FridayVideoCard>
            ))}
          </FridayVideoGrid>

          {/* ✅ 페이지네이션 */}
          <FridayPaginationWrapper>
            {totalPages > maxVisible && (
              <FridayPagnationArrowButton
                onClick={handlePrevGroup}
                disabled={pageGroup === 0}
              >
                〈
              </FridayPagnationArrowButton>
            )}

            {pagesToShow.map((page) => (
              <FridayPageNationButton
                key={page}
                onClick={() => setPage(page)}
                disabled={page === currentPage}
                active={page === currentPage}
              >
                {page}
              </FridayPageNationButton>
            ))}

            {totalPages > maxVisible && (
              <FridayPagnationArrowButton
                onClick={handleNextGroup}
                disabled={(pageGroup + 1) * maxVisible >= totalPages}
              >
                〉
              </FridayPagnationArrowButton>
            )}
          </FridayPaginationWrapper>
        </>
      )}
    </FridayWrapper>
  );
}

export default Friday;

const FridayWrapper = styled.div`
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

const FridayTitle = styled.div`
  font-size: 1.5vw;
  height: 3vw;
  padding: 2vw 0;
  display: flex;
  align-items: center;
  ${({ theme }) => theme.media.tablet} {
    height: 4vw; /* 예: 60px 고정 */
    padding: 3vw 0;
    font-size: 3vw;
  }
`;

const FridayLoadingWrapper = styled.div`
  width: 100%;
  position: relative; /* ✅ overlay를 위한 기준 컨테이너 */
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 2rem;
`;

const FridayLoadingOverlay = styled.div`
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

const FridayLoadingText = styled.p`
  margin-top: 1rem;
  font-size: 1rem;
  color: #444;
  font-weight: 500;
`;

const FridaySkeletonGrid = styled.div`
  margin-top: 2rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
  width: 100%;
`;

const FridaySkeletonCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const FridaySkeletonThumb = styled.div`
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

const FridaySkeletonText = styled.div`
  width: 80%;
  height: 16px;
  margin-top: 0.8rem;
  border-radius: 6px;
  background: #ececec;
`;

/* ✅ 썸네일 리스트 그리드 */
const FridayVideoGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
  list-style: none;
  padding: 0;
  margin-top: 2rem;
`;

/* ✅ 개별 영상 카드 */
const FridayVideoCard = styled.li`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const FridayThumbnail = styled.img`
  width: 100%;
  height: auto;
  border-radius: 10px;
  object-fit: cover;
`;

const FridayVideoTitle = styled.p`
  margin-top: 0.8rem;
  font-size: 1rem;
  text-align: center;
`;

/* ✅ 새로운 페이지네이션 스타일 */
const FridayPaginationWrapper = styled.div`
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

const FridayPageNationButton = styled.button<{ active?: boolean }>`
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

const FridayPagnationArrowButton = styled(FridayPageNationButton)`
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
