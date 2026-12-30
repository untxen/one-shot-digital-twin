# One-time, networked installation. This script never receives a camera frame.
$ErrorActionPreference = 'Stop'
$modelRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..\.r03\models\Cosmos-Reason2-2B'))
# Simoji redistributes NVIDIA 9ce19a195e423419c349abfc86fd07178b230561
# under the NVIDIA Open Model License. No executable files are fetched.
$modelRelease = 'https://huggingface.co/Simoji/Cosmos-Reason2-2B/resolve/e11b59e1dea3767d747b693e70d2db8931ef398c/'
$modelHashes = [ordered]@{
    'NOTICE' = '5ec23378565b52cc8f34d373cd1cd1d3c9cbed3d73b80c9456b80052b401ef36'
    'LICENSE_NVIDIA_OPEN_MODEL.md' = '3f744ecb9abf8cb3e5abc917714f5db8a9dd99286fea97944ec20d1072f03218'
    'chat_template.json' = '6f8a6a55027e3da5160105556cda5dd69f6423f1c32645f6730d32de7773d0c4'
    'config.json' = 'bec4b3d446efa05807365c9e1cec03ac590836879d02f3a6da879971154bdd3b'
    'generation_config.json' = '1e241830b48b397cb0900101421df5450baddc7adf01e5fc86b5615865f3bae4'
    'merges.txt' = '599bab54075088774b1733fde865d5bd747cbcc7a547c5bc12610e874e26f5e3'
    'preprocessor_config.json' = '27225450ac9c6529872ee1924fcb0962ff5634834f817040f444118116f4e516'
    'tokenizer_config.json' = 'c2da771801886ad9ae98181793ffd3dfb7f1af30f6f7c6a4e15d7dbba52e2399'
    'tokenizer.json' = 'a5d85b6dcc535e6b93115a9ef287e6132fdbf30270da6218194ba742261173c7'
    'video_preprocessor_config.json' = '7768af27c1fafa9cc9011c1dc20067e03f8915e03b63504550e11d5066986d13'
    'vocab.json' = 'ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910'
    'model.safetensors' = 'fa5a6e6ef4fce40216b185cc48a3b24d31637ac3e2ba69c107ed1f389c1e6ede'
}

function Get-VerifiedVisionFile([string]$Url, [string]$Path, [string]$Digest) {
    if (Test-Path -LiteralPath $Path) {
        if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -eq $Digest) { return }
        throw "Unexpected SHA-256 for $Path. Move the file aside before retrying."
    }
    $partial = "$Path.partial"
    & curl.exe --disable --fail --location --proto '=https' --retry 3 --connect-timeout 20 --continue-at - --output $partial $Url
    if ($LASTEXITCODE -ne 0) { throw "Download interrupted. Run download.ps1 again to resume $partial." }
    if ((Get-FileHash -LiteralPath $partial -Algorithm SHA256).Hash -ne $Digest) {
        throw "SHA-256 mismatch. Move $partial aside before retrying."
    }
    Move-Item -LiteralPath $partial -Destination $Path
}

Write-Host 'Built on NVIDIA Cosmos. BF16 model redistributed by Simoji under NVIDIA Open Model License.'
Write-Host 'https://huggingface.co/nvidia/Cosmos-Reason2-2B'
[void][IO.Directory]::CreateDirectory($modelRoot)
foreach ($file in $modelHashes.Keys) {
    Get-VerifiedVisionFile ($modelRelease + $file) (Join-Path $modelRoot $file) $modelHashes[$file]
}
Write-Host 'Cosmos model verified. Inference is offline.'
