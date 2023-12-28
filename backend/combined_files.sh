#!/bin/bash

# Define the output file
outputFile="combined_output.txt"

# Clear the content of the output file if it already exists
> "$outputFile"

# Find all files, excluding node_modules and venv directories, and process them
while IFS= read -r -d '' file; do
    # Write the relative path and file name to the output file
    relativePath="${file#./}"
    echo "--- $relativePath ---" >> "$outputFile"
    
    # Append the file content to the output file
    cat "$file" >> "$outputFile"
done < <(find . -type f -not -path '*/node_modules/*' -not -path '*/venv/*' -not -name 'package.json' -not -name 'package-lock.json' -print0)


echo "All files have been combined into $outputFile"
