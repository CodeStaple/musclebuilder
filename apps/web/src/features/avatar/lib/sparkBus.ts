type SparkListener = (position: [number, number, number], color: string) => void;

const listeners = new Set<SparkListener>();

export const sparkBus = {
  spawn(position: [number, number, number], color: string) {
    listeners.forEach((fn) => fn(position, color));
  },
  subscribe(fn: SparkListener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
