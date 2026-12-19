import React, { useRef, useState, useEffect } from 'react';
import styled from 'styled-components';
import { useMutation, useQuery } from '@apollo/client';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuid } from 'uuid';
import { arrayMove } from '@dnd-kit/sortable';
import { BoardBlock, BoardType } from '../../../types/types';
import BoadBlockEditor from '../../../components/AdminComponents/AdminBoaderBlockEditor';
import EditorInput from '../../../components/AdminComponents/EditorInput';
import { PAGE_IDS, useTabConcurrency } from '../../../hooks/useTabConcurrency';
import { useMe } from '../../../hooks/useMe';
import {
  EDIT_CHURCH_ALBUM_BOARD,
  FIND_CHURCH_ALBUM_BOARD_BY_ID_QUERY,
} from '../../../types/grapql_call';
import ChurchAlbumBlockToolbar from '../../../components/AdminComponents/ChurchAlbumBlockToolbar';

// React(CRA / Webpack) 환경변수 사용. 비워두면 현재 도메인 기준 상대경로(/uploads/...)로 호출
const UPLOAD_BASE_URL = (process.env.REACT_APP_API_URL ?? '').replace(/\/+$/, '');

type ErrorPayload = {
  message?: string;
  error?: string;
  exists?: boolean;
  url?: string;
};

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export default function EditChurchAlbumBoard() {
  useTabConcurrency(PAGE_IDS.CHURCH_ALBUM);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [author, setAuthor] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  const { data: meData, loading: meLoading } = useMe();

  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<BoardBlock[]>([]);
  const [uploading, setUploading] = useState(false);

  const { data: boardData, loading: boardLoading } = useQuery(FIND_CHURCH_ALBUM_BOARD_BY_ID_QUERY, {
    variables: { id: Number(id) },
    skip: !id,
    fetchPolicy: 'network-only',
  });

  const [editBoard, { loading: editLoading }] = useMutation(EDIT_CHURCH_ALBUM_BOARD);

  const getYoutubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  const getSafeFileData = (
    file: File,
  ): { safeName: string; isValid: boolean; message?: string } => {
    const safeName = file.name.replace(/\s+/g, '-');
    const forbiddenChars = /[\\<>|^!*{}[\]"`~#()+=,;: @&]/;

    if (forbiddenChars.test(safeName)) {
      return {
        safeName,
        isValid: false,
        message: `파일명에 허용되지 않는 특수문자가 있습니다.\n\n사용 불가: [ / \\ < > | ^ ! * { } [ ] " \` ~ # ( ) + = , ; : @ & ]`,
      };
    }

    if (safeName.includes('..')) {
      return {
        safeName,
        isValid: false,
        message: '파일명에 마침표를 연속(..)으로 사용할 수 없습니다.',
      };
    }

    return { safeName, isValid: true };
  };

  const checkFileExists = async (fileName: string): Promise<boolean> => {
    const query = new URLSearchParams({
      fileName,
      boardType: String(BoardType.CHURCH_ALBUM),
    });

    const response = await fetch(`${UPLOAD_BASE_URL}/uploads/check-exists?${query.toString()}`, {
      credentials: 'include',
    });

    const rawText = await response.text();
    let data: ErrorPayload | null = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      throw new Error(data?.message || `파일 중복 확인 실패 (${response.status})`);
    }

    return Boolean(data?.exists);
  };

  const uploadFile = async (file: File): Promise<string> => {
    const { safeName, isValid, message } = getSafeFileData(file);

    if (!isValid) {
      throw new Error(message || '유효하지 않은 파일명입니다.');
    }

    const formData = new FormData();
    formData.append('file', file, safeName);
    formData.append('originalFileName', file.name);
    formData.append('boardType', String(BoardType.CHURCH_ALBUM));
    formData.append('subPath', 'album');

    const response = await fetch(`${UPLOAD_BASE_URL}/uploads/file`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    const rawText = await response.text();
    let parsed: ErrorPayload | null = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      throw new Error(
        parsed?.message || parsed?.error || rawText || `서버 파일 업로드 실패 (${response.status})`,
      );
    }

    if (!parsed?.url) {
      throw new Error('업로드 응답에 url이 없습니다.');
    }

    return parsed.url;
  };

  useEffect(() => {
    if (meLoading || boardLoading) return;
    if (!boardData?.findChurchAlbumBoardById?.ok) return;

    const board = boardData.findChurchAlbumBoardById.result;
    const me = meData?.me;

    if (me && board) {
      const userRole = String(me.role || '').toUpperCase();
      const isAdmin = userRole === 'ADMIN' || userRole === 'SUPERADMIN';
      const isOwner = board.user?.id && Number(me.id) === Number(board.user.id);

      if (!isAdmin && !isOwner) {
        alert('게시글 수정 권한이 없습니다.');
        navigate('/admin/church-album');
        return;
      }

      setTitle(board.title || '');
      setAuthor(board.author || '');

      if (board.blocks) {
        const initialBlocks: BoardBlock[] = board.blocks.map((b: any) => {
          const normalizedType = String(b.type || '').toLowerCase();
          const isImage = normalizedType === 'image';
          const isVideo = normalizedType === 'video';

          let processedFileName = '';
          if (isImage && b.url) {
            const fullFileName = b.url.split('/').pop() || '';
            const underscoreIndex = fullFileName.indexOf('_');
            processedFileName =
              underscoreIndex !== -1
                ? safeDecode(fullFileName.substring(underscoreIndex + 1))
                : safeDecode(fullFileName);
          }

          return {
            id: uuid(),
            type: normalizedType as BoardBlock['type'],
            content: b.content || '',
            url: isVideo ? b.url : '',
            previewUrl: isImage ? b.url : '',
            fileName: isImage ? processedFileName : '',
            isThumbnail: isImage && b.url === board.thumbnailUrl,
            selected: false,
          } as BoardBlock;
        });
        setBlocks(initialBlocks);
      }
    }
  }, [boardData, boardLoading, meData, meLoading, navigate]);

  const addTextBlock = () =>
    setBlocks((prev) => [...prev, { id: uuid(), type: 'text', content: '', selected: false }]);

  const updateTextBlock = (blockId: string, content: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId && b.type === 'text' ? { ...b, content } : b)),
    );
  };

  const addImageBlock = (files: FileList) => {
    const newBlocks: BoardBlock[] = Array.from(files).map((file) => ({
      id: uuid(),
      type: 'image',
      file,
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
      isThumbnail: false,
      selected: false,
    }));
    setBlocks((prev) => [...prev, ...newBlocks]);
  };

  const addVideoBlock = () => {
    const url = window.prompt('유튜브 영상 주소를 입력해주세요.');
    if (!url) return;

    const videoId = getYoutubeId(url);
    if (!videoId) return alert('올바른 유튜브 주소가 아닙니다.');

    setBlocks((prev) => [
      ...prev,
      {
        id: uuid(),
        type: 'video',
        url: `https://www.youtube.com/embed/${videoId}`,
        selected: false,
      },
    ]);
  };

  const updateVideoUrl = (blockId: string, url: string) => {
    setBlocks((prev) =>
      prev.map((block) => {
        if (block.id === blockId && block.type === 'video') {
          const videoId = getYoutubeId(url);
          const nextUrl = videoId ? `https://www.youtube.com/embed/${videoId}` : url;
          return { ...block, url: nextUrl };
        }
        return block;
      }),
    );
  };

  const setThumbnail = (id: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.type === 'image' ? { ...b, isThumbnail: b.id === id } : b)),
    );
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => {
      const target = prev.find((b) => b.id === blockId);
      if (target?.type === 'image' && target.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((b) => b.id !== blockId);
    });
  };

  const reorderBlocks = (activeId: string, overId: string) => {
    setBlocks((prev) => {
      const oldIndex = prev.findIndex((b) => b.id === activeId);
      const newIndex = prev.findIndex((b) => b.id === overId);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const replaceImageBlock = (blockId: string, input: File | FileList | File[]) => {
    const fileArray = input instanceof File ? [input] : Array.from(input);
    if (!fileArray.length) return;
    const newFile = fileArray[0];

    setBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== blockId || block.type !== 'image') return block;
        if (block.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(block.previewUrl);
        return {
          ...block,
          file: newFile,
          fileName: newFile.name,
          previewUrl: URL.createObjectURL(newFile),
        };
      }),
    );
  };

  const onSubmit = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!id) return;
    try {
      setUploading(true);

      const newImageFiles = blocks
        .filter(
          (b): b is Extract<BoardBlock, { type: 'image' }> => b.type === 'image' && Boolean(b.file),
        )
        .map((b) => b.file!);

      for (const file of newImageFiles) {
        const { safeName, isValid, message } = getSafeFileData(file);
        if (!isValid) {
          throw new Error(message || '유효하지 않은 파일명입니다.');
        }
        const isDuplicate = await checkFileExists(safeName);
        if (isDuplicate) {
          if (!window.confirm(`'${safeName}' 파일이 이미 존재합니다. 덮어쓰시겠습니까?`)) {
            return;
          }
        }
      }

      const finalBlocks: { type: string; content?: string; url?: string }[] = [];
      let finalThumbnailUrl = '';

      for (const block of blocks) {
        if (block.type === 'text') {
          finalBlocks.push({ type: 'TEXT', content: block.content });
        } else if (block.type === 'image') {
          const url = block.file ? await uploadFile(block.file) : block.previewUrl;
          finalBlocks.push({ type: 'IMAGE', url });

          if (block.isThumbnail) {
            finalThumbnailUrl = url;
          }
        } else if (block.type === 'video') {
          finalBlocks.push({ type: 'VIDEO', url: block.url });
        }
      }

      if (!finalThumbnailUrl) {
        const firstImage = finalBlocks.find((b) => b.type === 'IMAGE');
        if (firstImage) {
          finalThumbnailUrl = firstImage.url || '';
        }
      }

      const result = await editBoard({
        variables: {
          input: {
            id: Number(id),
            title: title.trim(),
            blocks: finalBlocks,
            thumbnailUrl: finalThumbnailUrl,
          },
        },
        refetchQueries: [
          {
            query: FIND_CHURCH_ALBUM_BOARD_BY_ID_QUERY,
            variables: { id: Number(id) },
          },
        ],
      });

      if (result.data?.editChurchAlbumBoard?.ok) {
        alert('수정되었습니다.');
        navigate('/admin/church-album');
      } else {
        if (!finalThumbnailUrl) {
          alert('썸네일 이미지를 생성 또는 선택해주세요.');
        } else {
          alert(result.data?.editChurchAlbumBoard?.error || '수정 실패');
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '서버 통신 장애';
      console.error(err);
      alert(`오류가 발생했습니다: ${message}`);
    } finally {
      setUploading(false);
    }
  };

  if (boardLoading) return <Container>데이터 로딩 중...</Container>;

  return (
    <Container>
      {(uploading || editLoading) && (
        <LoadingOverlay>
          <Spinner />
          <LoadingText>데이터를 안전하게 저장하고 있습니다...</LoadingText>
          <span style={{ fontSize: '14px', opacity: 0.8 }}>잠시만 기다려 주세요.</span>
        </LoadingOverlay>
      )}
      <HeaderArea>
        <h2>게시글 수정</h2>
        <AuthorBox>
          <span>작성자:</span>
          <strong>{author || '정보 없음'}</strong>
        </AuthorBox>
      </HeaderArea>

      <TwoColumnLayout>
        <EditorSection>
          <EditorInput
            placeholder="제목"
            ref={titleRef}
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
          />
          <BoadBlockEditor
            blocks={blocks}
            onRemoveBlock={removeBlock}
            onChangeText={updateTextBlock}
            onReorder={reorderBlocks}
            onReplaceImage={replaceImageBlock}
            onToggleSelect={(blockId: string) => {
              setBlocks((prev) =>
                prev.map((b) => (b.id === blockId ? { ...b, selected: !b.selected } : b)),
              );
            }}
            onRemoveSelected={() => {
              setBlocks((prev) => prev.filter((b) => !b.selected));
            }}
            onChangeVideoUrl={updateVideoUrl}
          />

          <ChurchAlbumBlockToolbar
            onAddText={addTextBlock}
            onAddImage={addImageBlock}
            onAddVideo={addVideoBlock}
            $hasThumbnail={blocks.some((b) => b.type === 'image' && b.isThumbnail)}
          />
        </EditorSection>

        <PreviewSection>
          {title && <PreviewTitle>{title}</PreviewTitle>}
          {blocks.map((block, index) => {
            if (block.type === 'image')
              return (
                <PreviewImageCard key={block.id}>
                  <img
                    src={block.previewUrl}
                    alt="preview"
                  />
                  <ThumbnailButton
                    type="button"
                    $active={block.isThumbnail}
                    onClick={() => setThumbnail(block.id)}
                  >
                    썸네일
                  </ThumbnailButton>
                </PreviewImageCard>
              );
            if (block.type === 'text')
              return (
                <HtmlContent
                  key={block.id}
                  dangerouslySetInnerHTML={{ __html: block.content }}
                />
              );
            if (block.type === 'video')
              return (
                <VideoPreviewWrapper key={block.id}>
                  <iframe
                    title={`${title || '앨범'} 유튜브 동영상 ${index + 1} (${block.id})`}
                    src={block.url}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </VideoPreviewWrapper>
              );
            return null;
          })}
        </PreviewSection>
      </TwoColumnLayout>

      <SubmitButton
        type="button"
        onClick={onSubmit}
        disabled={editLoading || uploading}
      >
        {uploading ? '이미지 업로드 중...' : '수정 완료'}
      </SubmitButton>
    </Container>
  );
}

const Container = styled.div`
  max-width: 100vw;
  margin: 0 auto;
  padding: 32px 24px 64px;
`;
const LoadingOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 9999;
  color: white;
  gap: 20px;
`;
const Spinner = styled.div`
  width: 50px;
  height: 50px;
  border: 5px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  border-top-color: #fff;
  animation: spin 1s ease-in-out infinite;

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;
const LoadingText = styled.p`
  font-size: 18px;
  font-weight: 600;
  margin: 0;
`;
const TwoColumnLayout = styled.div`
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 40px;
`;
const HeaderArea = styled.div`
  margin-bottom: 24px;
  h2 {
    margin-bottom: 4px;
  }
`;
const AuthorBox = styled.div`
  display: flex;
  gap: 8px;
  font-size: 14px;
  color: #666;
  strong {
    color: #222;
  }
`;
const EditorSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;
const PreviewSection = styled.div`
  background: #f9fafb;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
`;
const PreviewTitle = styled.h3`
  font-size: 20px;
  font-weight: 700;
`;
const PreviewImageCard = styled.div`
  position: relative;
  img {
    width: 100%;
    border-radius: 8px;
  }
`;
const ThumbnailButton = styled.button<{ $active?: boolean }>`
  position: absolute;
  top: 8px;
  right: 8px;
  background: ${({ $active }) => ($active ? '#2f80ed' : '#9ca3af')};
  color: white;
  border: none;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 16px;
`;
const HtmlContent = styled.div`
  font-size: 14px;
  line-height: 1.6;
  width: 100%;
  overflow-wrap: break-word;

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    table-layout: fixed;
  }

  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 10px;
    white-space: pre-wrap;
    word-break: break-all;
    overflow: hidden;
  }

  p {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-all;
  }
`;
const SubmitButton = styled.button`
  margin-top: 40px;
  width: 100%;
  height: 52px;
  background: #2f80ed;
  color: white;
  font-weight: 600;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  &:disabled {
    background: #cbd5e1;
  }
`;
const VideoPreviewWrapper = styled.div`
  position: relative;
  width: 100%;
  padding-bottom: 56.25%;
  height: 0;
  border-radius: 8px;
  overflow: hidden;

  iframe {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }
`;
