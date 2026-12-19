import React, { useRef, useState } from 'react';
import styled from 'styled-components';
import { useMutation } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { v4 as uuid } from 'uuid';
import { arrayMove } from '@dnd-kit/sortable';
import { BoardBlock, BoardType } from '../../../types/types';
import { useMe } from '../../../hooks/useMe';
import BoadBlockEditor from '../../../components/AdminComponents/AdminBoaderBlockEditor';
import EditorInput from '../../../components/AdminComponents/EditorInput';
import { PAGE_IDS, useTabConcurrency } from '../../../hooks/useTabConcurrency';
import { CREATE_CHURCH_ALBUM_BOARD_MUTATION } from '../../../types/grapql_call';
import ChurchAlbumBlockToolbar from '../../../components/AdminComponents/ChurchAlbumBlockToolbar';

// React(CRA / Webpack) 환경변수 사용. 비워두면 현재 도메인 기준 상대경로(/uploads/...)로 호출
const UPLOAD_BASE_URL = (process.env.REACT_APP_API_URL ?? '').replace(/\/+$/, '');

type ErrorPayload = {
  message?: string;
  error?: string;
  url?: string;
};

export default function CreateChurchAlbumBoard() {
  useTabConcurrency(PAGE_IDS.CHURCH_ALBUM);
  const navigate = useNavigate();
  const { data: meData, loading: meLoading } = useMe();
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');

  const [blocks, setBlocks] = useState<BoardBlock[]>([]);
  const [uploading, setUploading] = useState(false);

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
    let data: { exists?: boolean; message?: string } | null = null;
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

  const uploadFileToHomeServer = async (file: File): Promise<string> => {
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
        parsed?.message ||
          parsed?.error ||
          rawText ||
          `${file.name} 업로드 실패 (${response.status})`,
      );
    }

    if (!parsed?.url) {
      throw new Error(`${file.name} 업로드 응답에 url이 없습니다.`);
    }

    return parsed.url;
  };

  const [createBoard, { loading }] = useMutation(CREATE_CHURCH_ALBUM_BOARD_MUTATION);

  const addTextBlock = () => {
    setBlocks((prev) => [...prev, { id: uuid(), type: 'text', content: '', selected: false }]);
  };

  const updateTextBlock = (blockId: string, content: string) => {
    setBlocks((prev) =>
      prev.map((block) =>
        block.id === blockId && block.type === 'text' ? { ...block, content } : block,
      ),
    );
  };

  const addImageBlock = (files: FileList) => {
    const noImagesYet = !blocks.some((b) => b.type === 'image');

    const newBlocks: BoardBlock[] = Array.from(files).map((file, index) => ({
      id: uuid(),
      type: 'image',
      file,
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
      isThumbnail: noImagesYet && index === 0,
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
      prev.map((block) =>
        block.type === 'image' ? { ...block, isThumbnail: block.id === id } : block,
      ),
    );
  };

  const replaceImageBlock = (blockId: string, input: File | FileList | File[]) => {
    const fileArray = input instanceof File ? [input] : Array.from(input);
    if (!fileArray.length) return;

    const newFile = fileArray[0];

    setBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== blockId || block.type !== 'image') return block;
        if (block.previewUrl.startsWith('blob:')) URL.revokeObjectURL(block.previewUrl);
        return {
          ...block,
          file: newFile,
          fileName: newFile.name,
          previewUrl: URL.createObjectURL(newFile),
        };
      }),
    );
  };

  const reorderBlocks = (activeId: string, overId: string) => {
    setBlocks((prev) => {
      const oldIndex = prev.findIndex((b) => b.id === activeId);
      const newIndex = prev.findIndex((b) => b.id === overId);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => {
      const target = prev.find((b) => b.id === blockId);
      if (target?.type === 'image' && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((block) => block.id !== blockId);
    });
  };

  const toggleSelectBlock = (blockId: string) => {
    setBlocks((prev) =>
      prev.map((block) => (block.id === blockId ? { ...block, selected: !block.selected } : block)),
    );
  };

  const removeSelectedBlocks = () => {
    setBlocks((prev) =>
      prev.filter((block) => {
        if (block.selected) {
          if (block.type === 'image' && block.previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(block.previewUrl);
          }
          return false;
        }
        return true;
      }),
    );
  };

  const onSubmit = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (meLoading) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      alert('제목을 입력해주세요.');
      return;
    }

    if (!blocks.length) {
      alert('내용을 입력해주세요.');
      return;
    }

    try {
      setUploading(true);

      const imageFiles = blocks
        .filter(
          (b): b is Extract<BoardBlock, { type: 'image' }> => b.type === 'image' && Boolean(b.file),
        )
        .map((b) => b.file!);

      for (const file of imageFiles) {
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
          const url = block.file ? await uploadFileToHomeServer(block.file) : block.previewUrl;
          finalBlocks.push({ type: 'IMAGE', url });
          if (block.isThumbnail) finalThumbnailUrl = url;
        } else if (block.type === 'video') {
          finalBlocks.push({ type: 'VIDEO', url: block.url });
        }
      }

      if (!finalThumbnailUrl) {
        const firstImage = finalBlocks.find((b) => b.type === 'IMAGE');
        finalThumbnailUrl = firstImage?.url || '';
      }

      const result = await createBoard({
        variables: {
          input: {
            title: trimmedTitle,
            blocks: finalBlocks,
            thumbnailUrl: finalThumbnailUrl,
          },
        },
      });

      const { ok, error } = result.data?.createChurchAlbumBoard || {};

      if (ok) {
        alert('게시글이 성공적으로 처리되었습니다.');
        navigate('/admin/church-album');
      } else {
        alert(`저장 실패: ${error || '알 수 없는 에러가 발생했습니다.'}`);
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : '서버와 통신 중 문제가 발생했습니다.';
      console.error(error);
      alert(`시스템 오류: ${message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Container>
      {(uploading || loading) && (
        <LoadingOverlay>
          <Spinner />
          <LoadingText>데이터를 안전하게 저장하고 있습니다...</LoadingText>
          <span style={{ fontSize: '14px', opacity: 0.8 }}>잠시만 기다려 주세요.</span>
        </LoadingOverlay>
      )}
      <h2>게시글 작성</h2>

      <TwoColumnLayout>
        <EditorSection>
          {meData?.me && (
            <AuthorBox>
              <span>작성자</span>
              <strong>{meData.me.nickname}</strong>
            </AuthorBox>
          )}

          <EditorInput
            placeholder="제목"
            ref={titleRef}
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
          />

          <BoadBlockEditor
            blocks={blocks}
            onReplaceImage={replaceImageBlock}
            onRemoveBlock={removeBlock}
            onChangeText={updateTextBlock}
            onToggleSelect={toggleSelectBlock}
            onRemoveSelected={removeSelectedBlocks}
            onReorder={reorderBlocks}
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
          {meData?.me && (
            <PreviewAuthor>
              <span>작성자</span>
              <strong>{meData.me.nickname}</strong>
            </PreviewAuthor>
          )}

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
        disabled={loading || uploading}
      >
        {uploading ? '파일 업로드 및 저장 중.....' : loading ? '저장 중...' : '등록'}
      </SubmitButton>
    </Container>
  );
}

const Container = styled.div`
  max-width: 100vw;
  margin: 0 auto;
  padding: 32px 24px 64px;

  h2 {
    font-size: 22px;
    font-weight: 700;
    margin-bottom: 32px;
  }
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

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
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
  min-height: 500px;
  display: flex;
  flex-direction: column;
  gap: 20px;
`;
const AuthorBox = styled.div`
  display: flex;
  gap: 8px;
  font-size: 14px;
`;
const PreviewAuthor = styled.div`
  display: flex;
  gap: 8px;
  font-size: 13px;
  color: #6b7280;
  strong {
    font-weight: 600;
    color: #111827;
  }
`;
const PreviewTitle = styled.h3`
  font-size: 20px;
  font-weight: 700;
  color: #111827;
  margin-top: 8px;
`;
const PreviewImageCard = styled.div`
  position: relative;
  display: flex;
  justify-content: center;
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
  font-size: 16px;
  padding: 4px 8px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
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
    cursor: not-allowed;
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
