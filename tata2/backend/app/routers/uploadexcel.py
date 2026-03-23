from fastapi import APIRouter, UploadFile, File, HTTPException
import pandas as pd
from io import BytesIO

router = APIRouter()

@router.post("/upload-excel/")
async def upload_excel(file: UploadFile = File(...)):
    try:
        contents = await file.read()

        df = pd.read_excel(BytesIO(contents))
        print(df)
        # return {
        #     "filename": file.filename,
        #     "rows": df.shape[0],
        #     "columns": df.shape[1],
        #     "columns_list": df.columns.tolist(),
        #     "sample_data": df.head(5).to_dict(orient="records"),
        # }

    except Exception as e:
        print(f"Error reading Excel: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")