import React, { useState, useRef, useEffect } from "react";

type SnapSide = "left" | "right" | "top" | "bottom" | null;

type WindowData = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  snap: SnapSide;
};

const CONTAINER_WIDTH = 800;
const CONTAINER_HEIGHT = 600;
const WINDOW_MIN_SIZE = 100;
const SNAP_THRESHOLD = 30;

function randomColor() {
  return "#" + Math.floor(Math.random() * 16777215).toString(16);
}

export default function WindowManager() {
  const [windows, setWindows] = useState<WindowData[]>([]);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Add window at random position & color
  const addWindow = () => {
    const id = windows.length ? windows[windows.length - 1].id + 1 : 1;
    const width = 300;
    const height = 200;
    const x = Math.floor(Math.random() * (CONTAINER_WIDTH - width));
    const y = Math.floor(Math.random() * (CONTAINER_HEIGHT - height));
    const color = randomColor();
    setWindows((prev) => [
      ...prev,
      { id, x, y, width, height, color, snap: null },
    ]);
  };

  // Remove window
  const closeWindow = (id: number) => {
    setWindows((prev) => {
      // On close, if window was snapped, expand other window if any snapped opposite side
      const closingWin = prev.find((w) => w.id === id);
      if (!closingWin) return prev;

      if (closingWin.snap) {
        // Find windows snapped opposite and expand them
        const oppositeSnap = oppositeSide(closingWin.snap);
        return prev
          .filter((w) => w.id !== id)
          .map((w) => {
            if (w.snap === oppositeSnap) {
              return {
                ...w,
                snap: null,
                width: w.snap === "left" || w.snap === "right" ? CONTAINER_WIDTH : w.width,
                height: w.snap === "top" || w.snap === "bottom" ? CONTAINER_HEIGHT : w.height,
                x: w.snap === "left" ? 0 : w.snap === "right" ? CONTAINER_WIDTH - w.width : w.x,
                y: w.snap === "top" ? 0 : w.snap === "bottom" ? CONTAINER_HEIGHT - w.height : w.y,
              };
            }
            return w;
          });
      }

      return prev.filter((w) => w.id !== id);
    });
  };

  // Helper to get opposite side for snapping
  function oppositeSide(side: SnapSide): SnapSide {
    switch (side) {
      case "left":
        return "right";
      case "right":
        return "left";
      case "top":
        return "bottom";
      case "bottom":
        return "top";
      default:
        return null;
    }
  }

  // Handle drag start on title bar
  const handleMouseDown = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    const win = windows.find((w) => w.id === id);
    if (!win) return;
    offset.current = {
      x: e.clientX - win.x,
      y: e.clientY - win.y,
    };
    setDraggingId(id);
  };

  // Dragging logic
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (draggingId === null) return;
      const newX = e.clientX - offset.current.x;
      const newY = e.clientY - offset.current.y;

      setWindows((prev) =>
        prev.map((w) => {
          if (w.id !== draggingId) return w;

          // Check snapping zones
          let snap: SnapSide = null;
          if (newX < SNAP_THRESHOLD) snap = "left";
          else if (newX + w.width > CONTAINER_WIDTH - SNAP_THRESHOLD) snap = "right";
          else if (newY < SNAP_THRESHOLD) snap = "top";
          else if (newY + w.height > CONTAINER_HEIGHT - SNAP_THRESHOLD) snap = "bottom";

          if (snap) {
            // Snap to half container size on snapped axis
            switch (snap) {
              case "left":
                return {
                  ...w,
                  x: 0,
                  y: 0,
                  width: CONTAINER_WIDTH / 2,
                  height: CONTAINER_HEIGHT,
                  snap,
                };
              case "right":
                return {
                  ...w,
                  x: CONTAINER_WIDTH / 2,
                  y: 0,
                  width: CONTAINER_WIDTH / 2,
                  height: CONTAINER_HEIGHT,
                  snap,
                };
              case "top":
                return {
                  ...w,
                  x: 0,
                  y: 0,
                  width: CONTAINER_WIDTH,
                  height: CONTAINER_HEIGHT / 2,
                  snap,
                };
              case "bottom":
                return {
                  ...w,
                  x: 0,
                  y: CONTAINER_HEIGHT / 2,
                  width: CONTAINER_WIDTH,
                  height: CONTAINER_HEIGHT / 2,
                  snap,
                };
              default:
                return w;
            }
          }

          // Not snapped: floating window with size 300x200
          return {
            ...w,
            x: Math.min(Math.max(newX, 0), CONTAINER_WIDTH - w.width),
            y: Math.min(Math.max(newY, 0), CONTAINER_HEIGHT - w.height),
            snap: null,
            width: 300,
            height: 200,
          };
        })
      );
    };

    const handleMouseUp = () => {
      setDraggingId(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingId]);

  // Render snap indicators for hovered snapping
  const [hoverSnap, setHoverSnap] = useState<SnapSide>(null);

  const renderSnapIndicator = () => {
    if (!hoverSnap) return null;

    let style: React.CSSProperties = {
      position: "absolute",
      backgroundColor: "rgba(0, 120, 255, 0.3)",
      zIndex: 9999,
      pointerEvents: "none",
    };

    switch (hoverSnap) {
      case "left":
        return <div style={{ ...style, left: 0, top: 0, bottom: 0, width: CONTAINER_WIDTH / 2 }} />;
      case "right":
        return <div style={{ ...style, right: 0, top: 0, bottom: 0, width: CONTAINER_WIDTH / 2 }} />;
      case "top":
        return <div style={{ ...style, left: 0, top: 0, right: 0, height: CONTAINER_HEIGHT / 2 }} />;
      case "bottom":
        return <div style={{ ...style, left: 0, bottom: 0, right: 0, height: CONTAINER_HEIGHT / 2 }} />;
      default:
        return null;
    }
  };

  // Track mouse move to show snap indicator
  const handleMouseMoveOnContainer = (e: React.MouseEvent) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (mouseX < SNAP_THRESHOLD) setHoverSnap("left");
    else if (mouseX > rect.width - SNAP_THRESHOLD) setHoverSnap("right");
    else if (mouseY < SNAP_THRESHOLD) setHoverSnap("top");
    else if (mouseY > rect.height - SNAP_THRESHOLD) setHoverSnap("bottom");
    else setHoverSnap(null);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMoveOnContainer}
      style={{
        position: "relative",
        width: CONTAINER_WIDTH,
        height: CONTAINER_HEIGHT,
        border: "2px solid #333",
        margin: "20px auto",
        background: "#eee",
        overflow: "hidden",
      }}
    >
      {renderSnapIndicator()}

      {windows.map((w) => (
        <div
          key={w.id}
          style={{
            position: "absolute",
            left: w.x,
            top: w.y,
            width: w.width,
            height: w.height,
            backgroundColor: w.color,
            boxShadow: "0 0 8px rgba(0,0,0,0.3)",
            borderRadius: 6,
            display: "flex",
            flexDirection: "column",
            userSelect: "none",
            zIndex: draggingId === w.id ? 1000 : 1,
          }}
        >
          {/* Title bar */}
          <div
            style={{
              height: 30,
              backgroundColor: "rgba(0,0,0,0.2)",
              cursor: "grab",
              padding: "0 10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTopLeftRadius: 6,
              borderTopRightRadius: 6,
            }}
            onMouseDown={(e) => handleMouseDown(e, w.id)}
          >
            <div style={{ color: "#222", fontWeight: "bold" }}>Window {w.id}</div>
            <button
              onClick={() => closeWindow(w.id)}
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 18,
                lineHeight: 1,
                color: "#900",
              }}
              title="Close"
            >
              ×
            </button>
          </div>

          {/* Content area */}
          <div style={{ flex: 1, padding: 10, color: "#222" }}>
            This is window {w.id}
          </div>
        </div>
      ))}

      {/* Add window button */}
      <button
        onClick={addWindow}
        style={{
          position: "absolute",
          bottom: 20,
          right: 20,
          width: 50,
          height: 50,
          borderRadius: "50%",
          border: "none",
          backgroundColor: "#0078ff",
          color: "white",
          fontSize: 30,
          cursor: "pointer",
          userSelect: "none",
        }}
        title="Add Window"
      >
        +
      </button>
    </div>
  );
}
