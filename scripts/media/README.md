# Narrated AZ-400 lessons

The site serves the rendered files from `public/media`. Python and the voice model are only needed when authoring new recordings. The synthetic English narration uses [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and the [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) runtime. Each lesson includes its primary documentation link in `clips.json`.

## Rebuild on Windows

Use Python 3.14 and the Segoe UI and Cascadia Mono fonts. From the project root, run the following PowerShell commands.

```powershell
New-Item -ItemType Directory -Force -Path .tmp/media
python -m pip install --target .tmp/media/packages --only-binary=:all: imageio-ffmpeg==0.8.2 Pillow==13.0.0 kokoro-onnx==0.4.7
$base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
curl.exe -fsSL "$base/kokoro-v1.0.onnx" -o ".tmp/media/kokoro-v1.0.onnx"
curl.exe -fsSL "$base/voices-v1.0.bin" -o ".tmp/media/voices-v1.0.bin"
Get-FileHash .tmp/media/kokoro-v1.0.onnx,.tmp/media/voices-v1.0.bin
```

The SHA-256 digests of the model and voices used to create these clips are `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5` and `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`, respectively.

Edit the spoken cues in `lessons.py` and the corresponding diagram states in `render.py` together. The preview step writes contact sheets to the temporary folder for visual inspection.

```powershell
python -B scripts/media/narrate.py
python -B scripts/media/render.py preview
python -B scripts/media/render.py
python -B scripts/media/verify.py
```

For a single video, supply a clip ID to the renderer, for example `python -B scripts/media/render.py jobs`. Narration is cached by line so an edit only regenerates changed speech.

## Additional references

- [GitHub OIDC subject formats](https://docs.github.com/en/actions/reference/security/oidc#immutable-subject-claims)
- [Azure Pipelines artifact handoff](https://learn.microsoft.com/en-us/azure/devops/pipelines/artifacts/pipeline-artifacts?view=azure-devops)
- [Grouped summaries in Kusto](https://learn.microsoft.com/en-us/kusto/query/summarize-operator?view=microsoft-fabric)
- [Bicep parameter files](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/parameter-files)
