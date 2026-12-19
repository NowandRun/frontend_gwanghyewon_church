import React, { useState, useEffect } from 'react';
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
  EDIT_CHURCH_INFORMATION_BOARD_MUTATION,
  FIND_CHURCH_INFORMATION_BOARD_BY_ID_QUERY,
} from '../../../types/grapql_call';
import ChurchInformationBlockToolbar from '../../../components/AdminComponents/ChurchInformationBlockToolbar';

// React(CRA / Webpack) 환경변수 사용. 비워두면 현재 도메인 기준 상대경로(/uploads/...)로 호출
const UPLOAD_BASE_URL = (process.env.REACT_APP_API_URL ?? '').replace(/\/+$/, '');

type ErrorPayload = {
  message?: string;
  error?: string;
  url?: string;
};

export default function EditChurchInformationBoard() {
  useTabConcurrency(PAGE_IDS.CHURCH_INFO);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: meData, loading: meLoading } = useMe();

  const [title, setTitle] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [author, setAuthor] = useState('');
  const [blocks, setBlocks] = useState<BoardBlock[]>([]);
  const [fileUrls, setFileUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const { data: boardData, loading: boardLoading } = useQuery(
    FIND_CHURCH_INFORMATION_BOARD_BY_ID_QUERY,
    { variables: { id: Number(id) }, skip: !id, fetchPolicy: 'network-only' },
  );

  const [editBoard, { loading: editLoading }] = useMutation(EDIT_CHURCH_INFORMATION_BOARD_MUTATION);

  const safeDecode = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };

  // 파일명에서 타임스탬프 접두사 제거
  const getCleanFileName = (url: string) => {
    if (!url) return 'file';
    const fullFileName = url.split('/').pop() || '';
    const decodedName = safeDecode(fullFileName);
    const underscoreIndex = decodedName.indexOf('_');

    if (underscoreIndex !== -1 && /^\d+$/.test(decodedName.substring(0, underscoreIndex))) {
      return decodedName.substring(underscoreIndex + 1);
    }
    return `수정됨 ${decodedName}`;
  };

  useEffect(() => {
    if (meLoading || boardLoading) return;
    if (!boardData?.findChurchInformationBoardById?.ok) return;

    const board = boardData.findChurchInformationBoardById.result;
    const me = meData?.me;

    if (me && board) {
      const userRole = String(me.role || '').toUpperCase();
      const isAdmin = userRole === 'ADMIN' || userRole === 'SUPERADMIN';
      const isOwner = board.user?.id && Number(me.id) === Number(board.user.id);

      if (!isAdmin && !isOwner) {
        alert('게시글 수정 권한이 없습니다.');
        navigate('/admin/church-info');
        return;
      }
    }

    setTitle(board.title || '');
    setIsPinned(board.isPinned || false);
    setAuthor(board.author || '');
    setFileUrls(board.fileUrls || []);

    if (board.blocks) {
      const initialBlocks: BoardBlock[] = board.blocks.map((b: any) => {
        const normalizedType = String(b.type || '').toLowerCase();
        const isImage = normalizedType === 'image';
        const isVideo = normalizedType === 'video';

        return {
          id: uuid(),
          type: normalizedType as BoardBlock['type'],
          selected: false,
          content: b.content,
          url: isVideo ? b.url : '',
          previewUrl: isImage ? b.url : '',
          fileName: isImage ? getCleanFileName(b.url) : '',
        } as BoardBlock;
      });
      setBlocks(initialBlocks);
    }
  }, [boardData, boardLoading, meData, meLoading, navigate]);

  const getSafeFileData = (file: File) => {
    const safeName = file.name.replace(/\s+/g, '-');
    const forbiddenChars = /[\\/:*?"<>|#%[\]{}!@'=`]/;

    if (forbiddenChars.test(safeName)) {
      return {
        safeName,
        isValid: false,
        message: `파일명에 허용되지 않는 특수문자(\\ / : * ? " < > | # % [ ] { } ! @ ' = \`)가 포함되어 있습니다.`,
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
      boardType: String(BoardType.CHURCH_INFORMATION),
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

  const uploadFileToStorage = async (
    file: File,
    subPath: 'images' | 'attachments' = 'attachments',
  ): Promise<string> => {
    const { safeName, isValid, message } = getSafeFileData(file);
    if (!isValid) {
      throw new Error(message || '유효하지 않은 파일명입니다.');
    }

    const formData = new FormData();
    formData.append('file', file, safeName);
    formData.append('originalFileName', file.name);
    formData.append('boardType', String(BoardType.CHURCH_INFORMATION));
    formData.append('subPath', subPath);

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

  const toggleSelectBlock = (blockId: string) => {
    setBlocks((prev) =>
      prev.map((block) => (block.id === blockId ? { ...block, selected: !block.selected } : block)),
    );
  };

  const removeSelectedBlocks = () => {
    setBlocks((prev) => {
      prev.forEach((block) => {
        if (block.selected && block.type === 'image' && block.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(block.previewUrl);
        }
      });
      return prev.filter((block) => !block.selected);
    });
  };

  const getYoutubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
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

  const onSubmit = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!id) return;

    try {
      setUploading(true);

      // 새로 추가/교체된 이미지 블록 파일 중복 확인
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

      const finalBlocks = [];
      for (const block of blocks) {
        if (block.type === 'text') {
          finalBlocks.push({ type: 'TEXT', content: block.content });
        } else if (block.type === 'image') {
          const url = block.file
            ? await uploadFileToStorage(block.file, 'images')
            : block.previewUrl;
          finalBlocks.push({ type: 'IMAGE', url });
        } else if (block.type === 'video') {
          finalBlocks.push({ type: 'VIDEO', url: block.url });
        }
      }

      const result = await editBoard({
        variables: {
          input: {
            id: Number(id),
            title: title.trim(),
            isPinned,
            blocks: finalBlocks,
            fileUrls,
          },
        },
        refetchQueries: [
          {
            query: FIND_CHURCH_INFORMATION_BOARD_BY_ID_QUERY,
            variables: { id: Number(id) },
          },
        ],
      });

      if (result.data?.editChurchInformationBoard?.ok) {
        alert('수정되었습니다.');
        navigate('/admin/church-info');
      } else {
        alert(`수정 실패: ${result.data?.editChurchInformationBoard?.error || '알 수 없는 에러'}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '오류가 발생했습니다.';
      alert(message);
    } finally {
      setUploading(false);
    }
  };

  if (boardLoading || meLoading) return <Container>로딩 중...</Container>;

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
        <HeaderToolRow>
          <AuthorBox>
            작성자: <strong>{author}</strong>
          </AuthorBox>
          <PinOption>
            <input
              type="checkbox"
              id="isPinnedEdit"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
            />
            <label htmlFor="isPinnedEdit">📌 중요 공지로 상단 고정</label>
          </PinOption>
        </HeaderToolRow>
      </HeaderArea>

      <TwoColumnLayout>
        <EditorSection>
          <EditorInput
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
            placeholder="제목"
          />
          <BoadBlockEditor
            blocks={blocks}
            onRemoveBlock={(blockId: string) =>
              setBlocks((prev) => prev.filter((b) => b.id !== blockId))
            }
            onChangeText={(blockId, txt) =>
              setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, content: txt } : b)))
            }
            onReorder={(a, o) => {
              const oldIdx = blocks.findIndex((b) => b.id === a);
              const newIdx = blocks.findIndex((b) => b.id === o);
              setBlocks(arrayMove(blocks, oldIdx, newIdx));
            }}
            onReplaceImage={(blockId, files) => {
              const file = (files as FileList)[0];
              if (!file) return;
              setBlocks((prev) =>
                prev.map((b) =>
                  b.id === blockId
                    ? {
                        ...b,
                        file,
                        previewUrl: URL.createObjectURL(file),
                        fileName: `[EDIT 이미지] ${file.name}`,
                      }
                    : b,
                ),
              );
            }}
            onToggleSelect={toggleSelectBlock}
            onRemoveSelected={removeSelectedBlocks}
            onChangeVideoUrl={updateVideoUrl}
          />
          <AttachmentSection>
            <label htmlFor="file-up">📎 파일 추가</label>
            <input
              id="file-up"
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={async (e) => {
                if (!e.target.files) return;
                const files = Array.from(e.target.files);
                e.target.value = '';
                try {
                  setUploading(true);
                  const newUrls: string[] = [];
                  for (const file of files) {
                    const { safeName, isValid, message } = getSafeFileData(file);
                    if (!isValid) {
                      throw new Error(message || '유효하지 않은 파일명입니다.');
                    }
                    const isDuplicate = await checkFileExists(safeName);
                    if (isDuplicate) {
                      if (
                        !window.confirm(`'${safeName}' 파일이 이미 존재합니다. 덮어쓰시겠습니까?`)
                      ) {
                        continue;
                      }
                    }
                    const uploadedUrl = await uploadFileToStorage(file, 'attachments');
                    newUrls.push(uploadedUrl);
                  }
                  if (newUrls.length > 0) {
                    setFileUrls((prev) => [...prev, ...newUrls]);
                  }
                } catch (error: unknown) {
                  const message = error instanceof Error ? error.message : '파일 업로드 실패';
                  alert(message);
                } finally {
                  setUploading(false);
                }
              }}
            />
            <FileList>
              {fileUrls.map((url, i) => (
                <FileItem key={i}>
                  <span>{getCleanFileName(url)}</span>
                  <button
                    type="button"
                    onClick={() => setFileUrls((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    삭제
                  </button>
                </FileItem>
              ))}
            </FileList>
          </AttachmentSection>
          <ChurchInformationBlockToolbar
            onAddText={() =>
              setBlocks([...blocks, { id: uuid(), type: 'text', content: '', selected: false }])
            }
            onAddImage={(f) => {
              const news = Array.from(f).map((file) => ({
                id: uuid(),
                type: 'image',
                file,
                previewUrl: URL.createObjectURL(file),
                selected: false,
                fileName: `[NEW 이미지] ${file.name}`,
              }));
              setBlocks([...blocks, ...(news as BoardBlock[])]);
            }}
            onAddVideo={addVideoBlock}
          />
        </EditorSection>

        <PreviewSection>
          {isPinned && <NoticeBadge>공지사항</NoticeBadge>}
          <PreviewTitle>{title || '제목 없음'}</PreviewTitle>
          {blocks.map((block, index) => {
            if (block.type === 'image')
              return (
                <PreviewImageCard key={block.id}>
                  <img
                    src={block.previewUrl}
                    alt="preview"
                  />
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
                    src={block.url}
                    title={`${title || '게시글'} 첨부 영상 ${index + 1} (${block.id})`}
                    frameBorder="0"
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
        수정 완료
      </SubmitButton>
    </Container>
  );
}

const HeaderArea = styled.div`
  margin-bottom: 24px;
`;
const HeaderToolRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
`;
const PinOption = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fff;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  input {
    cursor: pointer;
  }
  label {
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    color: #475569;
  }
`;
const NoticeBadge = styled.span`
  background: #fee2e2;
  color: #ef4444;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  width: fit-content;
`;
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
const EditorSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;
const AttachmentSection = styled.div`
  margin-top: 20px;
  padding: 15px;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  label {
    color: #2f80ed;
    cursor: pointer;
    font-weight: 600;
  }
`;
const FileList = styled.div`
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
`;
const FileItem = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  background: #fff;
  padding: 5px 10px;
  border-radius: 4px;
  button {
    color: #eb5757;
    border: none;
    background: none;
    cursor: pointer;
  }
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
  img {
    width: 100%;
    border-radius: 8px;
  }
`;
const HtmlContent = styled.div`
  font-size: 14px;
  line-height: 1.6;
  word-break: break-all;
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
const AuthorBox = styled.div`
  font-size: 14px;
  color: #666;
  strong {
    color: #222;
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
