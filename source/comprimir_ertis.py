#!/usr/bin/env python3
"""Compress embedded PBR JPEG/PNG textures inside ERTIS GLB 2.0 files without altering meshes or UVs."""
import io, json, os, struct, sys
from PIL import Image

def compress_glb(src_path, dst_path, max_size=1024, quality=82):
    data = open(src_path, 'rb').read()
    magic, version, total_len = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67 and version == 2, f'Invalid GLB: {src_path}'
    jlen, jtype = struct.unpack_from('<II', data, 12)
    assert jtype == 0x4E4F534A
    gltf = json.loads(data[20:20+jlen])
    boff = 20 + jlen
    blen, btype = struct.unpack_from('<II', data, boff)
    assert btype == 0x004E4942
    old_bin = data[boff+8:boff+8+blen]

    img_bvs = {}
    for idx, img in enumerate(gltf.get('images', [])):
        if 'bufferView' in img:
            img_bvs[img['bufferView']] = idx

    new_bin = bytearray()
    for bv_idx, bv in enumerate(gltf.get('bufferViews', [])):
        off = bv.get('byteOffset', 0)
        length = bv['byteLength']
        chunk = old_bin[off:off+length]
        if bv_idx in img_bvs:
            im = Image.open(io.BytesIO(chunk))
            if max(im.size) > max_size:
                im = im.resize((max_size, max_size), Image.Resampling.LANCZOS)
            out = io.BytesIO()
            img_def = gltf['images'][img_bvs[bv_idx]]
            if im.mode in ('RGBA', 'LA') or 'transparency' in im.info:
                im.save(out, format='PNG', optimize=True)
                img_def['mimeType'] = 'image/png'
            else:
                if im.mode != 'RGB':
                    im = im.convert('RGB')
                im.save(out, format='JPEG', quality=quality, optimize=True, progressive=False)
                img_def['mimeType'] = 'image/jpeg'
            chunk = out.getvalue()
        # 4-byte align every bufferView
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv['byteOffset'] = len(new_bin)
        bv['byteLength'] = len(chunk)
        new_bin.extend(chunk)

    while len(new_bin) % 4 != 0:
        new_bin.append(0)
    gltf['buffers'][0]['byteLength'] = len(new_bin)

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(json_bytes) % 4 != 0:
        json_bytes += b' '

    total = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    with open(dst_path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack('<II', len(new_bin), 0x004E4942))
        f.write(new_bin)
    return len(data), total

if __name__ == '__main__':
    src_root = '/workspace/shared/ertis/ERTIS-Fleet'
    dst_root = '/workspace/haker/dealer/dist/modelos/ertis'
    manifest = json.load(open(os.path.join(src_root, 'models-manifest.json')))
    want = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    tot_old = tot_new = 0
    for v in manifest['vehicles']:
        if want and v['id'] not in want:
            continue
        for rel, max_sz, q in [(v['file'], 1024, 82), (v['trafficFile'], 512, 78)]:
            src = os.path.join(src_root, rel)
            # rel is 'models/ertis-XX-foo.glb' or 'models/traffic/ertis-XX-foo-traffic.glb'
            sub = rel[len('models/'):] if rel.startswith('models/') else rel
            dst = os.path.join(dst_root, sub)
            o, n = compress_glb(src, dst, max_sz, q)
            tot_old += o; tot_new += n
            print(f'{v["id"]} {sub}: {o//1024} KB -> {n//1024} KB ({100*n/o:.0f}%)')
    print(f'TOTAL: {tot_old//1024} KB -> {tot_new//1024} KB ({100*tot_new/tot_old:.0f}%)')
