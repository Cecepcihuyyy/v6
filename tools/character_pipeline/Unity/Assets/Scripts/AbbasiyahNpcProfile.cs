using UnityEngine;

public class AbbasiyahNpcProfile : MonoBehaviour
{
    public enum Role { Caliph, Scholar, Physician, Mathematician, Librarian, Student, CourtOfficial }
    public Role role;
    public string historicalName;
    [TextArea] public string biography;
    [TextArea] public string dialogueIntro;
    public AudioSource voiceSource;
    public Animator animator;
    public SkinnedMeshRenderer face;
    public int smileIndex = 0, blinkIndex = 1, talkAIndex = 2, talkOIndex = 3;

    public void SetExpression(string expression)
    {
        if (!face) return;
        face.SetBlendShapeWeight(smileIndex, expression=="Smile" ? 100 : 0);
        face.SetBlendShapeWeight(blinkIndex, expression=="Blink" ? 100 : 0);
    }
    public void Speak()
    {
        if (animator) animator.SetTrigger("Talk");
        if (voiceSource && voiceSource.clip) voiceSource.Play();
    }
    public void SetTalkingMouth(float normalized)
    {
        if (!face) return;
        face.SetBlendShapeWeight(talkAIndex, Mathf.Clamp01(normalized)*100);
        face.SetBlendShapeWeight(talkOIndex, (1-Mathf.Clamp01(normalized))*70);
    }
    public void Greet()
    {
        if (animator) animator.SetTrigger("Greet");
        SetExpression("Smile");
    }
}
