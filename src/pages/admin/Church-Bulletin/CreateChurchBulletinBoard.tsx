import React, { useRef, useState } from 'react';
import styled from 'styled-components';
import { useMutation } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { arrayMove } from '@dnd-kit/sortable';
import { BoardBlock, BoardType, NoVideoBoardBlock } from '../../../types/types';
import { useMe } from '../../../hooks/useMe';
import BoadBlockEditor from '../../../components/AdminComponents/AdminBoaderBlockEditor';
import EditorInput from '../../../components/AdminComponents/EditorInput';
import * as pdfjsLib from 'pdfjs-dist';
import { PAGE_IDS, useTabConcurrency } from '../../../hooks/useTabConcurrency';
import { CREATE_CHURCH_BULLETIN_BOARD_MUTATION } from '../../../types/grapql_call';
import ChurchBulletinBlockToolbar from '../../../components/AdminComponents/ChurchBulletinBlockToolbar';

// React(CRA / Webpack) 환경변수 사용. 비워두면 현재 도메인 기준 상대경로(/uploads/...)로 호출
const UPLOAD_BASE_URL = (process.env.REACT_APP_API_URL ?? '').replace(/\/+$/, '');

type ErrorPayload = {
  message?: string;
  error?: string;
  url?: string;
};

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

export default function CreateChurchBulletinBoard() {
  useTabConcurrency(PAGE_IDS.CHURCH_BULLETIN);
  const navigate = useNavigate();
  const { data: meData, loading: meLoading } = useMe();
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<NoVideoBoardBlock[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  /* =============================
      함수 로직 (CRUD 및 핸들러)
  ============================== */
  const updateTextBlock = (blockId: string, content: string) => {
    setBlocks((prev) =>
      prev.map((block) =>
        block.id === blockId && block.type === 'text' ? { ...block, content } : block,
      ),
    );
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => prev.filter((block) => block.id !== blockId));
  };

  const toggleSelectBlock = (blockId: string) => {
    setBlocks((prev) =>
      prev.map((block) => (block.id === blockId ? { ...block, selected: !block.selected } : block)),
    );
  };

  const removeSelectedBlocks = () => {
    setBlocks((prev) => prev.filter((block) => !block.selected));
  };

  const reorderBlocks = (activeId: string, overId: string) => {
    setBlocks((prev) => {
      const oldIndex = prev.findIndex((b) => b.id === activeId);
      const newIndex = prev.findIndex((b) => b.id === overId);
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const replaceImageBlock = (blockId: string, input: File | FileList | File[]) => {
    const file = input instanceof File ? input : input[0];
    if (!file) return;
    setBlocks((prev) =>
      prev.map((block) =>
        block.id === blockId && block.type === 'image'
          ? { ...block, file, previewUrl: URL.createObjectURL(file), fileName: file.name }
          : block,
      ),
    );
  };

  const addImageBlock = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const newBlock: BoardBlock = {
      id: `img-${Date.now()}`,
      type: 'image',
      file,
      previewUrl: URL.createObjectURL(file),
      fileName: file.name,
      isThumbnail: blocks.length === 0,
      selected: false,
    };
    setBlocks((prev) => [...prev, newBlock as NoVideoBoardBlock]);
  };

  const setThumbnail = (id: string) => {
    setBlocks((prev) =>
      prev.map((block) =>
        block.type === 'image' ? { ...block, isThumbnail: block.id === id } : block,
      ),
    );
  };

  /* =============================
      스토리지 & PDF 로직
  ============================== */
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
      boardType: String(BoardType.CHURCH_BULLETIN),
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
    subPath: 'pdfs' | 'thumbnails' | 'images' = 'pdfs',
  ): Promise<string> => {
    const { safeName, isValid, message } = getSafeFileData(file);
    if (!isValid) {
      throw new Error(message || '유효하지 않은 파일명입니다.');
    }

    const formData = new FormData();
    formData.append('file', file, safeName);
    formData.append('originalFileName', file.name);
    formData.append('boardType', String(BoardType.CHURCH_BULLETIN));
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

  const onAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArray = Array.from(e.target.files);

    const hasNonPdf = filesArray.some((file) => file.type !== 'application/pdf');
    if (hasNonPdf) {
      alert('PDF 파일만 업로드 가능합니다.');
      e.target.value = '';
      return;
    }

    const validPdfs: File[] = [];

    for (const file of filesArray) {
      const { isValid, message } = getSafeFileData(file);
      if (!isValid) {
        alert(message);
        continue;
      }

      try {
        const thumbFile = await generatePdfThumbnail(file);
        const newBlock: BoardBlock = {
          id: `pdf-${Date.now()}-${Math.random()}`,
          type: 'image',
          file: thumbFile,
          previewUrl: URL.createObjectURL(thumbFile),
          fileName: `${file.name}_thumb.jpg`,
          isThumbnail: blocks.length === 0,
          selected: false,
        };
        setBlocks((prev) => [...prev, newBlock as NoVideoBoardBlock]);
        validPdfs.push(file);
      } catch (err) {
        console.error(err);
        alert(`${file.name}의 썸네일을 생성하지 못했습니다.`);
      }
    }

    setPendingFiles((prev) => [...prev, ...validPdfs]);
    e.target.value = '';
  };

  const generatePdfThumbnail = async (file: File): Promise<File> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        disableFontFace: true,
      });

      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.0 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      await page.render({
        canvasContext: context,
        viewport,
        canvas,
      }).promise;

      return new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(new File([blob], `${file.name}_thumb.jpg`, { type: 'image/jpeg' }));
            } else {
              reject(new Error('Canvas to Blob conversion failed'));
            }
          },
          'image/jpeg',
          0.8,
        );
      });
    } catch (error) {
      console.error('PDF Thumbnail Error:', error);
      throw new Error('PDF 썸네일 생성에 실패했습니다. 파일 형식을 확인해주세요.');
    }
  };

  const [createBoard, { loading }] = useMutation(CREATE_CHURCH_BULLETIN_BOARD_MUTATION);

  const onSubmit = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (meLoading) return;
    if (!title.trim()) {
      alert('제목을 입력해주세요.');
      return;
    }
    if (blocks.length === 0) {
      alert('내용(이미지 또는 텍스트)을 추가해주세요.');
      return;
    }

    try {
      setUploading(true);

      const blockFiles = blocks
        .filter(
          (b): b is Extract<NoVideoBoardBlock, { type: 'image' }> =>
            b.type === 'image' && b.file instanceof File,
        )
        .map((b) => b.file!);
      const filesToCheck = [...pendingFiles, ...blockFiles];

      for (const file of filesToCheck) {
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

      const uploadedFileUrls = await Promise.all(
        pendingFiles.map((file) => uploadFileToStorage(file, 'pdfs')),
      );

      let finalThumbnailUrl = '';
      const finalBlocks = [];

      for (const block of blocks) {
        if (block.type === 'image') {
          let url = '';
          if (block.file instanceof File) {
            const subPath = block.id.startsWith('pdf-') ? 'thumbnails' : 'images';
            url = await uploadFileToStorage(block.file, subPath);
          } else {
            url = block.previewUrl;
          }

          finalBlocks.push({ type: 'IMAGE', url });
          if (block.isThumbnail) finalThumbnailUrl = url;
        } else if (block.type === 'text') {
          finalBlocks.push({
            type: 'TEXT',
            content: (block as any).content || '',
          });
        }
      }

      const { data: resultData } = await createBoard({
        variables: {
          input: {
            title: title.trim(),
            blocks: finalBlocks,
            thumbnailUrl:
              finalThumbnailUrl || (finalBlocks.find((b) => b.type === 'IMAGE') as any)?.url || '',
            fileUrls: uploadedFileUrls,
          },
        },
      });

      const { ok, error } = resultData?.createChurchBulletinBoard || {};

      if (ok) {
        alert('저장되었습니다.');
        navigate('/admin/church-bulletin');
      } else {
        alert(error || '서버 저장 중 오류가 발생했습니다.');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('제출 에러 상세:', error);
      alert(`제출 중 에러 발생: ${message}`);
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
          />

          <AttachmentSection>
            <label htmlFor="file-upload">📎 파일 첨부하기 (현재 {pendingFiles.length}개)</label>
            <input
              id="file-upload"
              type="file"
              multiple
              accept="application/pdf"
              onChange={onAddFiles}
              style={{ display: 'none' }}
            />
            <FileList>
              {pendingFiles.map((file, i) => (
                <FileItem key={i}>
                  <span>{file.name}</span>
                  <button
                    type="button"
                    onClick={() => setPendingFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    삭제
                  </button>
                </FileItem>
              ))}
            </FileList>
          </AttachmentSection>

          <ChurchBulletinBlockToolbar
            onAddImage={addImageBlock}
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
          {blocks.map((block) =>
            block.type === 'image' ? (
              <PreviewImageCard key={block.id}>
                <img
                  src={block.previewUrl}
                  alt={block.fileName}
                />
                <ThumbnailButton
                  type="button"
                  $active={block.isThumbnail}
                  onClick={() => setThumbnail(block.id)}
                >
                  썸네일
                </ThumbnailButton>
              </PreviewImageCard>
            ) : (
              <HtmlContent
                key={block.id}
                dangerouslySetInnerHTML={{ __html: block.content }}
              />
            ),
          )}
        </PreviewSection>
      </TwoColumnLayout>

      <SubmitButton
        type="button"
        onClick={onSubmit}
        disabled={loading || uploading}
      >
        {uploading ? '파일 업로드 및 저장 중..' : '등록'}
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
