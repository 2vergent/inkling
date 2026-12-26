const PATHS = {
  close: "M6 6l12 12M18 6L6 18",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.5v.1",
  next: "M7 6l8 6-8 6zM18 6v12",
  pause: "M8 5v14M16 5v14",
  play: "M7 5l12 7-12 7z",
  previous: "M17 6l-8 6 8 6zM6 6v12",
  replay: "M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.5L20 20",
  send: "M12 19V5M6 11l6-6 6 6",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
