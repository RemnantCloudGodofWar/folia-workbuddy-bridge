'use strict';

// src/sse.cjs
// Converts a streamed OpenAI-compatible response into one chat completion for clients that asked
// for stream: false. Folia normally streams, but connection tests and other local tools may not.

const asText = (value) => {
    if (typeof value === 'string') return value;
    if (!Array.isArray(value)) return '';
    return value
        .map((part) => {
            if (typeof part === 'string') return part;
            if (part && typeof part === 'object' && typeof part.text === 'string') return part.text;
            return '';
        })
        .join('');
};

const parseSsePayloads = (text) => {
    const payloads = [];
    let data = [];
    const flush = () => {
        if (!data.length) return;
        payloads.push(data.join('\n'));
        data = [];
    };
    for (const rawLine of String(text).replace(/\r\n?/g, '\n').split('\n')) {
        if (rawLine === '') {
            flush();
            continue;
        }
        if (rawLine.startsWith('data:')) {
            data.push(rawLine.slice(5).replace(/^ /, ''));
        }
    }
    flush();
    return payloads;
};

const mergeToolCalls = (target, deltas) => {
    if (!Array.isArray(deltas)) return;
    for (const delta of deltas) {
        if (!delta || typeof delta !== 'object') continue;
        const index = Number.isInteger(delta.index) ? delta.index : target.length;
        if (!target[index]) target[index] = { id: '', type: 'function', function: { name: '', arguments: '' } };
        const call = target[index];
        if (typeof delta.id === 'string') call.id += delta.id;
        if (typeof delta.type === 'string') call.type = delta.type;
        const fn = delta.function;
        if (fn && typeof fn === 'object') {
            if (typeof fn.name === 'string') call.function.name += fn.name;
            if (typeof fn.arguments === 'string') call.function.arguments += fn.arguments;
        }
    }
};

const headersForJson = (response) => {
    const headers = new Headers();
    headers.set('content-type', 'application/json; charset=utf-8');
    headers.set('cache-control', 'no-store');
    const signIn = response.headers.get('x-magpie-sign-in');
    if (signIn) headers.set('x-workbuddy-sign-in', signIn);
    return headers;
};

async function collectOpenAIChatResponse(response) {
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !/text\/event-stream/i.test(contentType)) {
        return response;
    }

    const raw = await response.text();
    let id = '';
    let model = '';
    let created = Math.floor(Date.now() / 1000);
    let content = '';
    let reasoning = '';
    let finishReason = null;
    let usage = null;
    let parsedAny = false;
    const toolCalls = [];

    for (const payload of parseSsePayloads(raw)) {
        if (!payload || payload === '[DONE]') continue;
        let chunk;
        try {
            chunk = JSON.parse(payload);
        } catch {
            continue;
        }
        parsedAny = true;
        if (chunk?.error) {
            const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' });
            return new Response(JSON.stringify({ error: chunk.error }), {
                status: 502,
                statusText: 'Bad Gateway',
                headers,
            });
        }
        if (typeof chunk?.id === 'string' && chunk.id) id = chunk.id;
        if (typeof chunk?.model === 'string' && chunk.model) model = chunk.model;
        if (Number.isFinite(chunk?.created)) created = chunk.created;
        if (chunk?.usage && typeof chunk.usage === 'object') usage = chunk.usage;
        const choice = Array.isArray(chunk?.choices) ? chunk.choices[0] : null;
        if (!choice) continue;
        const delta = choice.delta && typeof choice.delta === 'object' ? choice.delta : choice.message;
        if (delta && typeof delta === 'object') {
            content += asText(delta.content);
            if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content;
            mergeToolCalls(toolCalls, delta.tool_calls);
        }
        if (typeof choice.finish_reason === 'string' && choice.finish_reason) {
            finishReason = choice.finish_reason;
        }
    }

    if (!parsedAny) {
        const headers = new Headers(response.headers);
        headers.delete('content-encoding');
        headers.delete('content-length');
        headers.delete('transfer-encoding');
        return new Response(raw, { status: response.status, statusText: response.statusText, headers });
    }

    const message = {
        role: 'assistant',
        content: toolCalls.length && !content ? null : content,
    };
    if (reasoning) message.reasoning_content = reasoning;
    if (toolCalls.length) message.tool_calls = toolCalls.filter(Boolean);
    const body = {
        id: id || `chatcmpl-workbuddy-${Date.now()}`,
        object: 'chat.completion',
        created,
        model,
        choices: [{
            index: 0,
            message,
            finish_reason: finishReason || (toolCalls.length ? 'tool_calls' : 'stop'),
        }],
        ...(usage ? { usage } : {}),
    };
    return new Response(JSON.stringify(body), {
        status: 200,
        headers: headersForJson(response),
    });
}

module.exports = {
    asText,
    collectOpenAIChatResponse,
    parseSsePayloads,
};
