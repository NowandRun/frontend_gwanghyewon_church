import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Video } from '../../types/types';

export interface PlaylistPageResult {
  videos: Video[];
  totalPages: number;
}

interface UsePlaylistPaginationOptions {
  fetcher: (page: number, limit: number) => Promise<PlaylistPageResult>;
  sectionName: string;
  pageSize?: number;
  maxVisible?: number;
}

export function usePlaylistPagination({
  fetcher,
  sectionName,
  pageSize = 10,
  maxVisible = 6,
}: UsePlaylistPaginationOptions) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPage = Number(searchParams.get('page'));
  const currentPage = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const pageGroup = Math.floor((currentPage - 1) / maxVisible);

  const setPage = useCallback(
    (nextPage: number, replace = false) => {
      const safePage = Math.max(1, nextPage);
      const nextParams = new URLSearchParams(searchParams);
      if (safePage === 1) {
        nextParams.delete('page');
      } else {
        nextParams.set('page', String(safePage));
      }
      setSearchParams(nextParams, { replace });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    let cancelled = false;

    const loadVideos = async () => {
      setLoading(true);
      try {
        const { videos: fetchedVideos, totalPages: fetchedTotalPages } = await fetcher(
          currentPage,
          pageSize,
        );
        if (cancelled) return;

        setVideos(fetchedVideos);
        setTotalPages(fetchedTotalPages);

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
  }, [currentPage, fetcher, pageSize, setPage]);

  const startPage = pageGroup * maxVisible + 1;
  const endPage = totalPages > 0 ? Math.min(startPage + maxVisible - 1, totalPages) : 0;
  const pagesToShow =
    endPage >= startPage
      ? Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i)
      : [];

  const handlePrevGroup = useCallback(() => {
    if (pageGroup > 0) {
      const prevGroup = pageGroup - 1;
      const targetPage = Math.min((prevGroup + 1) * maxVisible, totalPages);
      setPage(targetPage);
    }
  }, [pageGroup, maxVisible, totalPages, setPage]);

  const handleNextGroup = useCallback(() => {
    if ((pageGroup + 1) * maxVisible < totalPages) {
      const nextGroup = pageGroup + 1;
      setPage(nextGroup * maxVisible + 1);
    }
  }, [pageGroup, maxVisible, totalPages, setPage]);

  const handleVideoClick = useCallback(
    (video: Video) => {
      navigate(`${video.videoId}`, {
        state: { video, sectionName, fromPage: currentPage },
      });
    },
    [navigate, sectionName, currentPage],
  );

  return {
    videos,
    totalPages,
    loading,
    currentPage,
    pageGroup,
    maxVisible,
    pagesToShow,
    setPage,
    handlePrevGroup,
    handleNextGroup,
    handleVideoClick,
  };
}
