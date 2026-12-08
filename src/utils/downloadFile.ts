import toast from 'react-hot-toast';

/**
 * Интерфейс для параметров скачивания файла
 */
interface DownloadFileParams {
  content: string;
  filename: string;
  mimeType?: string;
  successMessage?: string;
  errorMessage?: string;
}

/**
 * Универсальная функция для скачивания файлов
 * Создает blob, временную ссылку и автоматически очищает ресурсы
 */
export function downloadFile({
  content,
  filename,
  mimeType = 'text/plain',
  successMessage,
  errorMessage
}: DownloadFileParams): void {
  // Проверяем, что контент не пустой
  if (!content) {
    const message = errorMessage || `${filename} недоступен для скачивания`;
    toast.error(message);
    return;
  }

  try {
    // Создаем blob из контента
    const blob = new Blob([content], { type: mimeType });

    // Создаем временный URL для blob
    const url = URL.createObjectURL(blob);

    // Создаем временную ссылку для скачивания
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;

    // Добавляем в DOM, кликаем и удаляем
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Очищаем временный URL
    URL.revokeObjectURL(url);

    // Показываем сообщение об успехе
    const message = successMessage || `${filename} успешно скачан`;
    toast.success(message);

  } catch (error) {
    console.error('Ошибка при скачивании файла:', error);
    const message = errorMessage || `Ошибка при скачивании ${filename}`;
    toast.error(message);
  }
}

/**
 * Скачивание файла с автоматическим определением типа по расширению
 */
export function downloadFileByExtension({
  content,
  filename,
  successMessage,
  errorMessage
}: Omit<DownloadFileParams, 'mimeType'>): void {
  // Определяем MIME тип по расширению файла
  const extension = filename.split('.').pop()?.toLowerCase();
  const mimeTypeMap: Record<string, string> = {
    'json': 'application/json',
    'sol': 'text/plain',
    'txt': 'text/plain',
    'js': 'text/javascript',
    'ts': 'text/typescript'
  };

  const mimeType = mimeTypeMap[extension || ''] || 'text/plain';

  downloadFile({
    content,
    filename,
    mimeType,
    successMessage,
    errorMessage
  });
}
