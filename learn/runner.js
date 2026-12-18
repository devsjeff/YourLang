let worker;
let timer;
let ready;
let finish;

export function warmup() {
  if (worker) return;
  worker = new Worker("./worker.js", { type: "module" });
  ready = new Promise((resolve) => {
    worker.onmessage = (event) => {
      if (event.data.ready) resolve(true);
      else if (event.data.failed) resolve(false);
      else finish?.(event.data);
    };
    worker.onerror = () => {
      resolve(false);
      stop("Python could not start. Check your connection and try again.");
    };
  });
}

export function stop(message = "Program stopped. You can edit it and run again.") {
  worker?.terminate();
  worker = null;
  finish?.({ retry: message });
}

export function execute(job) {
  warmup();
  return new Promise((resolve) => {
    const current = worker;
    finish = (report) => {
      clearTimeout(timer);
      finish = null;
      resolve(report);
    };
    timer = setTimeout(() => stop("Python is taking a while to load. Try running again."), 45000);
    ready.then((ok) => {
      if (worker !== current) return;
      if (!ok) return stop("Python could not load. Check your connection and try again.");
      clearTimeout(timer);
      timer = setTimeout(
        () => stop("This ran for over 4 seconds. Check that your loops have a way to stop."),
        4000,
      );
      worker.postMessage(job);
    });
  });
}
