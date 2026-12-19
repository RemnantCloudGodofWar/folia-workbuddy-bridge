'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { collectOpenAIChatResponse, parseSsePayloads } = require('../mod/src/sse.cjs');

test('parseSsePayloads keeps multiline data and ignores comments', () => {
    const payloads = parseSsePayloads(': ping\r\ndata: {"a":\r\ndata: 1}\r\n\r\ndata: [DONE]\r\n\r\n');
    assert.deepEqual(payloads, ['{"a":\n1}', '[DONE]']);
});

test('collectOpenAIChatResponse folds OpenAI-style chunks into one JSON completion', async () => {
    const stream = [
        'data: {"id":"chat-1","model":"deepseek-v4.1-flash","created":10,"choices":[{"index":0,"delta":{"role":"assistant","reasoning_content":"先想"}}]}',
        '',
        'data: {"id":"chat-1","model":"deepseek-v4.1-flash","created":10,"choices":[{"index":0,"delta":{"content":"你"}}]}',
        '',
        'data: {"id":"chat-1","model":"deepseek-v4.1-flash","created":10,"choices":[{"index":0,"delta":{"content":"好"},"finish_reason":"stop"}],"usage":{"prompt_tokens":3,"completion_tokens":2}}',
        '',
        'data: [DONE]',
        '',
        '',
    ].join('\n');
    const response = await collectOpenAIChatResponse(new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream', 'x-magpie-sign-in': 'kept' },
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-workbuddy-sign-in'), 'kept');
    const body = await response.json();
    assert.equal(body.object, 'chat.completion');
    assert.equal(body.model, 'deepseek-v4.1-flash');
    assert.equal(body.choices[0].message.content, '你好');
    assert.equal(body.choices[0].message.reasoning_content, '先想');
    assert.equal(body.usage.completion_tokens, 2);
});

test('collectOpenAIChatResponse joins streamed tool call fragments', async () => {
    const stream = [
        'data: {"choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_","type":"function","function":{"name":"get_","arguments":"{\\"q\\":"}}]}}]}',
        '',
        'data: {"choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"1","function":{"name":"weather","arguments":"\\"x\\"}"}}]},"finish_reason":"tool_calls"}]}',
        '',
        'data: [DONE]',
        '',
    ].join('\n');
    const response = await collectOpenAIChatResponse(new Response(stream, {
        headers: { 'content-type': 'text/event-stream' },
    }));
    const body = await response.json();
    assert.equal(body.choices[0].message.content, null);
    assert.equal(body.choices[0].finish_reason, 'tool_calls');
    assert.deepEqual(body.choices[0].message.tool_calls[0], {
        id: 'call_1',
        type: 'function',
        function: { name: 'get_weather', arguments: '{"q":"x"}' },
    });
});

test('collectOpenAIChatResponse leaves errors and non-SSE responses intact', async () => {
    const plain = await collectOpenAIChatResponse(new Response('{"ok":true}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
    }));
    assert.equal(await plain.text(), '{"ok":true}');

    const streamedError = await collectOpenAIChatResponse(new Response(
        'data: {"error":{"message":"denied","code":"11140"}}\n\n',
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
    ));
    assert.equal(streamedError.status, 502);
    assert.equal((await streamedError.json()).error.code, '11140');
});
