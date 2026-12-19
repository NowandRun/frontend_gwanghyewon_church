import React, { useRef, useState } from 'react';
import styled from 'styled-components';
import { useMutation } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { v4 as uuid } from 'uuid';
import { arrayMove } from '@dnd-kit/sortable';
import { API_BASE_URL, BoardBlock, BoardType } from '../../../types/types';
import { useMe } from '../../../hooks/useMe';
import BoadBlockEditor from '../../../components/AdminComponents/AdminBoaderBlockEditor';
import EditorInput from '../../../components/AdminComponents/EditorInput';
import { PAGE_IDS, useTabConcurrency } from '../../../hooks/useTabConcurrency';
import { CREATE_CHURCH_INFORMATION_BOARD_MUTATION } from '../../../types/grapql_call';
import ChurchInformationBlockToolbar from '../../../components/AdminComponents/ChurchInformationBlockToolbar';

export default function CreateChurchInformationBoard() {
  useTabConcurrency(PAGE_IDS.CHURCH_INFO); // 훅 호출만으로 적용
  const navigate = useNavigate();
  const { data: meData } = useMe();
  const titleRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [blocks, setBlocks] = useState<BoardBlock[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  // 🚀 유튜브 ID 추출 유틸 (Shorts 포함 모든 주소 대응)
  const getYoutubeId = (url: string) => {
    // shorts/ 경로를 인식할 수 있도록 정규식 업데이트
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  // 🚀 누락되었던 이미지 교체 함수 정의
  const replaceImageBlock = (blockId: string, newFile: File) => {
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

  const getSafeFileData = (file: File) => {
    // 공백을 하이픈으로 치환
    const safeName = file.name.replace(/\s+/g, '-');

    /**
     * S3 및 URL에서 문제를 일으키는 특수문자들:
     * \ / : * ? " < > |  (OS 파일 시스템 제한 문자)
     * # % [ ] { }        (URL 예약 및 특수 기호)
     * ! ` ' @ =          (S3에서 권장하지 않는 특수 문자)
     */
    const forbiddenChars = /[\\/:*?"<>|#%[\]{}!@'=`]/;

    if (forbiddenChars.test(safeName)) {
      return {
        safeName,
        isValid: false,
        message: `파일명에 허용되지 않는 특수문자(\\ / : * ? " < > | # % [ ] { } ! @ ' = \`)가 포함되어 있습니다.`,
      };
    }

    return { safeName, isValid: true };
  };

  // 🚀 파일명 중복 체크 함수 (API를 통해 S3에 해당 경로/파일명이 있는지 확인)
  const checkFileExists = async (fileName: string): Promise<boolean> => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/uploads/check-exists?fileName=${encodeURIComponent(fileName)}&boardType=${
          BoardType.CHURCH_INFORMATION
        }`,
      );
      const data = await response.json();
      return !!data.exists;
    } catch (e) {
      console.error('파일 중복 확인 중 오류:', e);
      return false;
    }
  };
  const uploadFileToS3 = async (file: File): Promise<string> => {
    const { safeName } = getSafeFileData(file);
    const formData = new FormData();
    formData.append('file', file, encodeURIComponent(safeName));
    formData.append('boardType', BoardType.CHURCH_INFORMATION);

    const response = await fetch('http://localhost:4000/uploads/file', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) throw new Error(`${file.name} 업로드 실패`);
    const data = await response.json();
    return data.url;
  };

  const [createBoard, { loading }] = useMutation(CREATE_CHURCH_INFORMATION_BOARD_MUTATION);

  /* --- 블록 및 파일 관리 로직 --- */
  const addImageBlock = (files: FileList) => {
    const newBlocks: BoardBlock[] = Array.from(files).map((file) => ({
      id: uuid(),
      type: 'image',
      file, // 실제 파일 객체 보관
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
      selected: false,
    }));
    setBlocks((prev) => [...prev, ...newBlocks]);
  };

  // 🚀 첨부 파일(하단) 선택 시 즉시 업로드하지 않고 리스트에 추가만 함
  const onAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    setPendingFiles((prev) => [...prev, ...files]);
    e.target.value = '';
  };

  const removePendingFile = (index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // 🚀 영상 블록 추가 로직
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
          // 1. 입력된 주소에서 유튜브 ID를 추출합니다.
          const videoId = getYoutubeId(url);

          // 2. ID가 정상적으로 추출되면 embed 주소로 변환하고,
          // 아직 타이핑 중이거나 잘못된 주소라면 입력한 url 그대로 둡니다.
          const nextUrl = videoId ? `https://www.youtube.com/embed/${videoId}` : url;

          return { ...block, url: nextUrl };
        }
        return block;
      }),
    );
  };

  /* --- 제출 로직 --- */
  const onSubmit = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!title.trim() || (!blocks.length && !pendingFiles.length)) {
      return alert('제목과 내용을 입력해주세요.');
    }

    try {
      setUploading(true);

      // 1. 파일명 중복 체크 (선택 사항: 전체 파일에 대해 확인)
      for (const file of pendingFiles) {
        const isDuplicate = await checkFileExists(file.name);
        if (isDuplicate) {
          if (!window.confirm(`'${file.name}' 파일이 이미 존재합니다. 덮어쓰시겠습니까?`)) {
            setUploading(false);
            return;
          }
        }
      }

      // 2. 에디터 내 이미지 블록들 업로드
      const finalBlocks = [];

      for (const block of blocks) {
        if (block.type === 'text') {
          finalBlocks.push({ type: 'TEXT', content: block.content });
        } else if (block.type === 'image' && block.file) {
          const url = await uploadFileToS3(block.file);
          finalBlocks.push({ type: 'IMAGE', url });
        } else if (block.type === 'video') {
          // 🚀 영상 블록 추가
          finalBlocks.push({ type: 'VIDEO', url: block.url });
        }
      }

      // 3. 하단 일반 첨부 파일들 일괄 업로드
      const finalFileUrls = await Promise.all(pendingFiles.map((file) => uploadFileToS3(file)));

      // 4. 게시글 생성 Mutation 실행
      const result = await createBoard({
        variables: {
          input: {
            title: title.trim(),
            isPinned,
            blocks: finalBlocks,
            fileUrls: finalFileUrls, // 업로드 완료된 S3 URL들
          },
        },
      });

      if (result.data?.createChurchInformationBoard.ok) {
        alert('등록되었습니다.');
        navigate('/admin/church-info');
      }
    } catch (error: any) {
      alert(error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Container>
      {/* 🚀 로딩 오버레이 추가: 저장/업로드 중일 때 화면 차단 */}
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
          <HeaderToolRow>
            {meData?.me && (
              <AuthorBox>
                <span>작성자</span>
                <strong>{meData.me.nickname}</strong>
              </AuthorBox>
            )}
            <PinOption>
              <input
                type="checkbox"
                id="isPinned"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              <label htmlFor="isPinned">📌 중요 공지로 상단 고정</label>
            </PinOption>
          </HeaderToolRow>

          <EditorInput
            placeholder="제목을 입력하세요"
            ref={titleRef}
            value={title}
            onChange={(e: any) => setTitle(e.target.value)}
          />

          <BoadBlockEditor
            blocks={blocks}
            onReplaceImage={(id, input) => {
              const files = input instanceof File ? [input] : Array.from(input);
              if (files[0]) replaceImageBlock(id, files[0]); // 이제 정상 작동함
            }}
            onRemoveBlock={(id) => setBlocks((prev) => prev.filter((b) => b.id !== id))}
            onChangeText={(id, txt) =>
              setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, content: txt } : b)))
            }
            onReorder={(a, o) =>
              setBlocks((prev) =>
                arrayMove(
                  prev,
                  prev.findIndex((b) => b.id === a),
                  prev.findIndex((b) => b.id === o),
                ),
              )
            }
            onToggleSelect={(id: string) =>
              setBlocks((prev) =>
                prev.map((b) => (b.id === id ? { ...b, selected: !b.selected } : b)),
              )
            }
            onRemoveSelected={() => setBlocks((prev) => prev.filter((b) => !b.selected))}
            onChangeVideoUrl={updateVideoUrl}
          />

          <AttachmentSection>
            <label htmlFor="file-upload">📎 파일 첨부하기 (등록 시 업로드됨)</label>
            <input
              id="file-upload"
              type="file"
              multiple
              onChange={onAddFiles}
              style={{ display: 'none' }}
            />
            <FileList>
              {pendingFiles.map((file, i) => (
                <FileItem key={i}>
                  <span>{file.name} (대기 중)</span>
                  <button onClick={() => removePendingFile(i)}>삭제</button>
                </FileItem>
              ))}
            </FileList>
          </AttachmentSection>

          <ChurchInformationBlockToolbar
            onAddText={() =>
              setBlocks([...blocks, { id: uuid(), type: 'text', content: '', selected: false }])
            }
            onAddImage={addImageBlock}
            onAddVideo={addVideoBlock} // 🚀 추가
          />
        </EditorSection>

        <PreviewSection>
          {isPinned && <NoticeBadge>공지사항</NoticeBadge>}
          <PreviewTitle>{title || '제목 없음'}</PreviewTitle>
          {blocks.map((block) => {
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
            // 🚀 영상 미리보기 추가
            if (block.type === 'video')
              return (
                <VideoPreviewWrapper key={block.id}>
                  <iframe
                    src={block.url}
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
        disabled={loading || uploading}
      >
        {uploading ? '파일 업로드 및 저장 중...' : '등록하기'}
      </SubmitButton>
    </Container>
  );
}

/* --- 공통 스타일 (하단 Edit와 공유) --- */
const HeaderToolRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
`;

const PinOption = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fff;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  cursor: pointer;

  input {
    cursor: pointer;
    width: 16px;
    height: 16px;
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
  h2 {
    font-size: 22px;
    margin-bottom: 32px;
  }
`;

/* --- 로딩 오버레이 스타일 --- */
const LoadingOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.5); // 화면 블럭 처리 (반투명 검정)
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 9999; // 최상단에 위치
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
const PreviewTitle = styled.h3`
  font-size: 20px;
  font-weight: 700;
  color: #111827;
`;
const PreviewImageCard = styled.div`
  display: flex;
  justify-content: center;
  img {
    width: 100%;
    border-radius: 8px;
  }
`;
const HtmlContent = styled.div`
  font-size: 14px;
  line-height: 1.6;
  width: 100%;
  overflow-wrap: break-word;
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  th,
  td {
    border: 1px solid #e5e7eb;
    padding: 10px;
    word-break: break-all;
  }
  p {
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

// 🚀 영상 미리보기 스타일
const VideoPreviewWrapper = styled.div`
  position: relative;
  width: 100%;
  padding-bottom: 56.25%; // 16:9 비율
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
