export function openExamWindow(url: string) {
  const features = [
    'popup=yes',
    `width=${window.screen.availWidth}`,
    `height=${window.screen.availHeight}`,
    'left=0',
    'top=0',
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=no',
    'resizable=yes',
    'scrollbars=yes',
  ].join(',');

  const win = window.open(url, '_blank', features);
  if (win) {
    win.focus();
  }
}

