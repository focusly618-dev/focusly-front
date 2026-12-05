import { useState, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateUser as updateReduxUser } from '@/redux/auth/auth.slice';
import axios from '@/api/axiosInstance';
import { uploadAvatarFile } from '@/api/User/apiUser';
import { notify, getFriendlyErrorMessage } from '@/utils';
import i18n from '@/i18n';

interface UseProfileCompletionProps {
  onNext: () => void;
}

export const useProfileCompletion = ({ onNext }: UseProfileCompletionProps) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const [fullName, setFullName] = useState(user?.name || '');
  const [jobTitle, setJobTitle] = useState((user?.jobTitle as string) || '');
  const [bio, setBio] = useState((user?.bio as string) || '');
  const [profileImage, setProfileImage] = useState(user?.picture || '');
  // What actually gets persisted via UserUpdate — a bare MinIO object key
  // after a fresh upload, or whatever `picture` already held (a Google
  // photo URL, or a previously-uploaded key) if the user never changes it.
  const [pictureToSave, setPictureToSave] = useState(user?.picture || '');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const { objectKey, previewUrl } = await uploadAvatarFile(file);
      setProfileImage(previewUrl);
      setPictureToSave(objectKey);
    } catch (error) {
      console.error('Error uploading avatar:', error);
      notify.error({
        title: i18n.t('errors.ui.avatarUpload'),
        description: getFriendlyErrorMessage(
          error,
          i18n.t('errors.ui.avatarUploadHint'),
        ),
      });
    } finally {
      setIsUploadingImage(false);
      event.target.value = '';
    }
  };

  const handleContinue = async () => {
    if (!user?.id) return;

    setIsLoading(true);
    try {
      const updateData = {
        name: fullName,
        jobTitle,
        bio,
        picture: pictureToSave,
      };

      // Send to backend
      const response = await axios.patch(`/users/${user.id}`, updateData);

      // Update Redux with the response from server
      dispatch(updateReduxUser(response.data));

      onNext();
    } catch (error) {
      console.error('Error saving profile:', error);
      // Optional: show toast error
    } finally {
      setIsLoading(false);
    }
  };

  return {
    fullName,
    setFullName,
    jobTitle,
    setJobTitle,
    bio,
    setBio,
    profileImage,
    fileInputRef,
    isLoading,
    isUploadingImage,
    handleImageClick,
    handleFileChange,
    handleContinue,
  };
};
