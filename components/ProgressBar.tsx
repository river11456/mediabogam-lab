export function ProgressBar({ done, started, total, style, hideLabel }: { done: number; started: number; total: number; style?: React.CSSProperties; hideLabel?: boolean }) {
  return (
    <div className="proj-prog" style={style}>
      <div className="bar" role="img" aria-label={`${total}편 중 ${done}편 완료`}>
        <i className="d" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        <i className="p" style={{ width: `${total ? ((started - done) / total) * 100 : 0}%` }} />
      </div>
      {!hideLabel && <span className="num">{done}/{total}편 완료</span>}
    </div>
  );
}
