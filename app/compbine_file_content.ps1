# Define the output file
$outputFile = "combined_output_refactored_code.txt"

# Get the full path of the script itself
$scriptPath = $MyInvocation.MyCommand.Definition

# Clear the content of the output file if it already exists
if (Test-Path $outputFile) {
    Clear-Content $outputFile
}

# Function to recursively get all files excluding node_modules and the script file
function Get-FilesRecursively {
    param (
        [string]$Path
    )

    Get-ChildItem -Path $Path -Recurse -File | Where-Object { -not ($_.FullName -match "\\node_modules\\") -and $_.FullName -ne $scriptPath }
}

# Get all files from the current directory, excluding node_modules and the script file
$files = Get-FilesRecursively -Path "."

# Loop through each file and append its content to the output file
foreach ($file in $files) {
    # Write the relative path and file name to the output file
    $relativePath = $file.FullName.Substring((Get-Location).Path.Length + 1)
    Write-Host "Processing file: $relativePath"
    Add-Content -Path $outputFile -Value "`n--- $relativePath ---`n"

    # Append the file content to the output file
    Get-Content $file.FullName | Add-Content -Path $outputFile
}

Write-Host "All files have been combined into $outputFile"
