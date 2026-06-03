export function ToastContainer({ toasts, dismiss }) {
  if (!toasts.length) return null;
  const icons = { success: '✓', error: '✕', info: '!' };
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`} onClick={() => dismiss(t.id)}>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{icons[t.type] || '!'}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
