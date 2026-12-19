
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
    }
    return res.json();
}

async function parseResponse<T>(res: Response): Promise<T> {
    if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
    }
    const text = await res.text();
    return (text ? JSON.parse(text) : {}) as T;
}

// multipart upload: no Content-Type header, the browser sets the boundary itself
async function postForm<T>(path: string, formData: FormData): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        body: formData,
    });
    return parseResponse<T>(res);
}

async function postEmpty<T>(path: string): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, { method: 'POST' });
    return parseResponse<T>(res);
}

export const apiClient = { post, postForm, postEmpty };