export function createInFlightReads(read) {
    const pending = new Map();
    return (key, ref) => {
        if (pending.has(key)) return pending.get(key);
        const promise = Promise.resolve().then(() => read(ref));
        pending.set(key, promise);
        const clear = () => { if (pending.get(key) === promise) pending.delete(key); };
        promise.then(clear, clear);
        return promise;
    };
}
