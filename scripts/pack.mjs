import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const modRoot = path.join(projectRoot, 'mod');
const packageJson = JSON.parse(readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(path.join(modRoot, 'mod.json'), 'utf8'));

if (packageJson.version !== manifest.version) {
    throw new Error(`package.json 与 mod.json 版本不一致：${packageJson.version} / ${manifest.version}`);
}
const clientEntry = `client-${packageJson.version}.mjs`;
const mainEntry = `main-${packageJson.version}.cjs`;
const packagedManifest = {
    ...manifest,
    main: mainEntry,
    client: clientEntry,
};

const posixPath = (filePath) => filePath.split(path.sep).join('/');

const walkFiles = (relativeDirectory) => {
    const directory = path.join(modRoot, relativeDirectory);
    const result = [];
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const relative = path.join(relativeDirectory, entry.name);
        if (entry.isDirectory()) {
            result.push(...walkFiles(relative));
        } else if (entry.isFile()) {
            result.push(posixPath(relative));
        }
    }
    return result;
};

const files = [
    'LICENSE',
    'README.md',
    'client.mjs',
    'main.cjs',
    'preview.jpg',
    ...walkFiles('src'),
    'vendor/LICENSE.magpie-plugins',
    'vendor/NOTICE.md',
    'vendor/workbuddy.mjs',
].sort();

for (const file of files) {
    const fullPath = path.join(modRoot, file);
    if (!existsSync(fullPath) || !statSync(fullPath).isFile()) {
        throw new Error(`缺少打包所需文件：${file}`);
    }
}

for (const entry of [manifest.main, manifest.client]) {
    if (entry && !files.includes(posixPath(entry))) {
        throw new Error(`清单入口未包含在安装包里：${entry}`);
    }
}

const crcTable = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
        value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
    }
    crcTable[index] = value >>> 0;
}

const crc32 = (buffer) => {
    let value = 0xffffffff;
    for (const byte of buffer) {
        value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
    }
    return (value ^ 0xffffffff) >>> 0;
};

const dosTime = 0;
const dosDate = (1 << 5) | 1;

const buildZip = (entries) => {
    if (entries.length > 0xffff) {
        throw new Error('安装包文件数超过 ZIP 格式上限');
    }

    const localParts = [];
    const centralParts = [];
    let localOffset = 0;

    for (const entry of entries) {
        const name = Buffer.from(entry.name, 'utf8');
        const uncompressed = entry.data;
        const compressed = deflateRawSync(uncompressed, { level: 9 });
        const useDeflate = compressed.length < uncompressed.length;
        const payload = useDeflate ? compressed : uncompressed;
        const method = useDeflate ? 8 : 0;
        const checksum = crc32(uncompressed);

        if (uncompressed.length > 0xffffffff || payload.length > 0xffffffff || localOffset > 0xffffffff) {
            throw new Error(`安装包条目超过 ZIP32 上限：${entry.name}`);
        }

        const local = Buffer.alloc(30 + name.length);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(method, 8);
        local.writeUInt16LE(dosTime, 10);
        local.writeUInt16LE(dosDate, 12);
        local.writeUInt32LE(checksum, 14);
        local.writeUInt32LE(payload.length, 18);
        local.writeUInt32LE(uncompressed.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28);
        name.copy(local, 30);
        localParts.push(local, payload);

        const central = Buffer.alloc(46 + name.length);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(method, 10);
        central.writeUInt16LE(dosTime, 12);
        central.writeUInt16LE(dosDate, 14);
        central.writeUInt32LE(checksum, 16);
        central.writeUInt32LE(payload.length, 20);
        central.writeUInt32LE(uncompressed.length, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt16LE(0, 30);
        central.writeUInt16LE(0, 32);
        central.writeUInt16LE(0, 34);
        central.writeUInt16LE(0, 36);
        central.writeUInt32LE(0, 38);
        central.writeUInt32LE(localOffset, 42);
        name.copy(central, 46);
        centralParts.push(central);

        localOffset += local.length + payload.length;
    }

    const centralDirectory = Buffer.concat(centralParts);
    if (localOffset > 0xffffffff || centralDirectory.length > 0xffffffff) {
        throw new Error('安装包超过 ZIP32 上限');
    }

    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(centralDirectory.length, 12);
    end.writeUInt32LE(localOffset, 16);
    end.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralDirectory, end]);
};

const entries = files
    .filter((name) => name !== 'client.mjs' && name !== 'main.cjs')
    .map((name) => ({
        name,
        data: readFileSync(path.join(modRoot, name)),
    }));
entries.push(
    {
        name: 'mod.json',
        data: Buffer.from(`${JSON.stringify(packagedManifest, null, 2)}\n`),
    },
    {
        name: clientEntry,
        data: readFileSync(path.join(modRoot, 'client.mjs')),
    },
    {
        name: mainEntry,
        data: readFileSync(path.join(modRoot, 'main.cjs')),
    },
);
entries.sort((left, right) => left.name.localeCompare(right.name));
const archive = buildZip(entries);
const outputPath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : path.resolve(projectRoot, '..', `${packageJson.name}-${packageJson.version}.zip`);

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, archive);

const digest = createHash('sha256').update(archive).digest('hex');
console.log(`安装包：${outputPath}`);
console.log(`文件数：${entries.length}`);
console.log(`大小：${archive.length} 字节`);
console.log(`SHA-256：${digest}`);
